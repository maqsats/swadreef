/*
 * The web side: /api/* goes to the core, everything else is a file of the built app (academy/dist).
 * Requests that change something must come from the app itself: they carry a header another site cannot add,
 * and the session cookie is not sent along from other sites.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, relative, sep } from 'node:path';
import { promisify } from 'node:util';
import { gzip, gzipSync } from 'node:zlib';
import { MAX_FILE } from '../core/homework.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
};
const MAX_JSON = 256 * 1024;
/* A file is held in memory until it has arrived whole, so what is on its way at one moment has a limit */
const COMING = { person: 2 * MAX_FILE, all: 8 * MAX_FILE };

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/* The built app, read once and kept in memory with its compressed copy */
const loadApp = (dir) => {
  const files = new Map();
  for (const name of readdirSync(dir, { recursive: true })) {
    const path = join(dir, name);
    if (!statSync(path).isFile()) continue;
    const body = readFileSync(path);
    const type = TYPES[extname(name)] ?? 'application/octet-stream';
    const url = '/' + relative(dir, path).split(sep).join('/');
    files.set(url, {
      body,
      gzip: /text|json|javascript|svg/.test(type) ? gzipSync(body) : null,
      type,
      etag: `"${createHash('sha256').update(body).digest('base64url').slice(0, 20)}"`,
      /* everything under /a/<hash>/ changes its address when it changes */
      cache: url.startsWith('/a/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
  }
  if (!files.has('/index.html')) throw new Error(`${dir} has no index.html: build the app first (npm run academy:build)`);
  files.set('/', files.get('/index.html'));
  return files;
};

const readBody = (req, limit) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    const tooBig = () => reject(Object.assign(new Error('too big'), { status: 413 }));
    if (Number(req.headers['content-length']) > limit) return tooBig();
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        req.pause();
        tooBig();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
    req.on('close', () => req.complete || reject(new Error('cut off')));
  });

const squeeze = promisify(gzip);
const takesGzip = (req) => /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');

const cookieOf = (req, name) => {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
};

/**
 * core: see core/index.js. dist: folder of the built app. baseUrl: the public address (https there makes the cookie Secure).
 * trustProxy: take the visitor's address from X-Forwarded-For; only behind a proxy that sets it.
 */
export const createWeb = ({ core, dist, baseUrl, trustProxy = false, log = console.error }) => {
  const app = loadApp(dist);
  const secure = baseUrl.startsWith('https:');
  const COOKIE = secure ? '__Host-sw' : 'sw';
  const coming = new Map(); // person -> bytes of uploads that are arriving or being stored

  /** Takes room for an upload; null when there is none left. Returns the function that gives it back. */
  const takeRoom = (who, size) => {
    const mine = coming.get(who) ?? 0;
    const all = [...coming.values()].reduce((a, b) => a + b, 0);
    if (mine + size > COMING.person || all + size > COMING.all) return null;
    coming.set(who, mine + size);
    return () => {
      const left = coming.get(who) - size;
      if (left) coming.set(who, left);
      else coming.delete(who);
    };
  };

  const api = async (req, res, url) => {
    const send = async (status, json, headers = {}) => {
      let body = Buffer.from(JSON.stringify(json));
      const zip = body.length > 4096 && takesGzip(req);
      if (zip) body = await squeeze(body);
      res.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'content-length': body.length,
        vary: 'accept-encoding',
        ...(zip ? { 'content-encoding': 'gzip' } : {}),
        ...headers,
      });
      res.end(body);
    };
    const changes = req.method !== 'GET' && req.method !== 'HEAD';
    if (changes && req.headers['x-academy'] !== '1') return send(403, { error: 'forbidden' });

    const upload = changes && url.pathname === '/api/files';
    const token = cookieOf(req, COOKIE);
    if (!upload) return answer(req, res, url, { send, changes, token });
    /* who sends it is asked before anything is taken in */
    const who = await core.whoIs(token);
    if (!who) return send(401, { error: 'signed_out' }, { connection: 'close' });
    const giveBack = takeRoom(who, Math.min(MAX_FILE, Number(req.headers['content-length'] ?? MAX_FILE)));
    if (!giveBack) return send(503, { error: 'busy' }, { connection: 'close' });
    try {
      await answer(req, res, url, { send, changes, token, upload });
    } finally {
      giveBack();
    }
  };

  const answer = async (req, res, url, { send, changes, token, upload = false }) => {
    let body;
    let bytes;
    if (changes) {
      try {
        bytes = await readBody(req, upload ? MAX_FILE : MAX_JSON);
      } catch (err) {
        if (err.status !== 413) return res.destroy();
        return send(413, { error: 'file_big', mb: MAX_FILE / 1024 / 1024 }, { connection: 'close' });
      }
      if (!upload && bytes.length)
        try {
          body = JSON.parse(bytes.toString('utf8'));
        } catch {
          return send(400, { error: 'invalid' });
        }
    }
    const forwarded = trustProxy ? req.headers['x-forwarded-for']?.split(',').at(-1).trim() : '';
    const out = await core.handle({
      method: req.method === 'HEAD' ? 'GET' : req.method,
      path: url.pathname.slice(4),
      query: Object.fromEntries(url.searchParams),
      body,
      bytes: upload ? bytes : undefined,
      token,
      once: req.headers['x-once'],
      ip: forwarded || req.socket.remoteAddress,
    });
    const headers = {};
    if (out.session) {
      const { token, maxAge } = out.session;
      headers['set-cookie'] =
        `${COOKIE}=${token ?? ''}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? Math.floor(maxAge / 1000) : 0}${secure ? '; Secure' : ''}`;
    }
    if (!out.file) return send(out.status, out.json, headers);
    /* what people upload is shown, never run */
    const etag = `"${out.file.id}"`;
    /* asked for again every time, so after signing out the browser's copy cannot be opened */
    const cache = { ...headers, etag, 'cache-control': 'private, no-cache' };
    if (req.headers['if-none-match'] === etag) return res.writeHead(304, cache).end();
    const name = encodeURIComponent(out.file.name).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16));
    res.writeHead(200, {
      ...cache,
      'content-type': out.file.type,
      'content-length': out.bytes.length,
      'content-disposition': `inline; filename*=UTF-8''${name}`,
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
    });
    res.end(out.bytes);
  };

  const page = (req, res, url) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    let path = url.pathname;
    try {
      path = decodeURIComponent(path);
    } catch {
      /* a broken address is simply not found */
    }
    const f = app.get(path);
    if (!f) return res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
    const headers = { 'content-type': f.type, 'cache-control': f.cache, etag: f.etag, vary: 'accept-encoding' };
    if (req.headers['if-none-match'] === f.etag) return res.writeHead(304, headers).end();
    const zip = f.gzip && takesGzip(req);
    const body = zip ? f.gzip : f.body;
    res.writeHead(200, { ...headers, 'content-length': body.length, ...(zip ? { 'content-encoding': 'gzip' } : {}) });
    res.end(req.method === 'HEAD' ? undefined : body);
  };

  return createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'same-origin');
    res.setHeader('content-security-policy', CSP);
    res.setHeader('permissions-policy', 'microphone=(self), camera=(), geolocation=()');
    if (secure) res.setHeader('strict-transport-security', 'max-age=31536000');
    try {
      const url = URL.parse('http://academy' + req.url);
      if (!url) return res.writeHead(400).end();
      if (url.pathname === '/healthz') return res.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
      if (url.pathname.startsWith('/api/')) await api(req, res, url);
      else page(req, res, url);
    } catch (err) {
      log(err);
      if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' });
      res.end('{"error":"server"}');
    }
  });
};
