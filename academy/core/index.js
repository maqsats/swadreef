/*
 * The academy's core: every rule of the product, with no idea where it runs. It needs
 *   db         { all, get, run, exec, tx }        SQLite (server/sqlite.mjs on a server, demo/sqlite.js in a browser)
 *   files      { put(id, bytes), get(id), drop(id), list() }
 *   passwords  { hash(password), verify(password, stored | null) }
 *   now()      the clock
 * and answers requests: handle({ method, path, query, body, bytes, token, ip, once }) -> { status, json | file + bytes, session }.
 * `once` is a key the app makes for each change: the same key again means the same press, not a second one.
 * `session` is set when the cookie must change: { token, maxAge }, token null to clear it.
 */
import * as auth from './auth.js';
import * as breaks from './breaks.js';
import * as calendar from './calendar.js';
import * as homework from './homework.js';
import * as lessons from './lessons.js';
import * as news from './news.js';
import * as people from './people.js';
import * as reading from './reading.js';
import * as report from './report.js';
import * as state from './state.js';
import { DAY, Fail, MINUTE } from './lib.js';
import { migrate } from './schema.js';

const ROUTES = [auth, people, lessons, breaks, homework, reading, news, calendar, report, state]
  .flatMap((m) => m.routes)
  .map(([line, run, rules = {}]) => {
    const [method, path] = line.split(' ');
    return { method, parts: path.slice(1).split('/'), run, ...rules };
  });

const match = (method, path) => {
  const parts = path.replace(/^\/|\/$/g, '').split('/');
  let known = false;
  for (const r of ROUTES) {
    if (r.parts.length !== parts.length) continue;
    const params = {};
    if (!r.parts.every((p, i) => (p[0] === ':' ? (params[p.slice(1)] = parts[i]) : p === parts[i]))) continue;
    if (r.method === method) return { route: r, params };
    known = true;
  }
  throw new Fail(known ? 405 : 404, 'not_found');
};

export const createCore = ({ db, files, passwords, now = Date.now, log = () => {} }) => {
  migrate(db);

  const context = (req) => {
    const ctx = {
      db,
      files,
      passwords,
      now: now(),
      body: req.body ?? {},
      bytes: req.bytes,
      query: req.query ?? {},
      ip: req.ip ?? '',
      session: undefined,
    };
    ctx.setSession = (token, maxAge = 0) => (ctx.session = { token, maxAge });
    return ctx;
  };

  /* An answer can get lost on its way. The app then asks again with the same key and gets the first answer,
     instead of a second student or a second payment. Kept in memory for a quarter of an hour. */
  const answered = new Map();
  const once = (key, run) => {
    const t = now();
    for (const [k, x] of answered) {
      if (x.until > t) break;
      answered.delete(k);
    }
    if (!answered.has(key)) {
      const out = (async () => run())();
      answered.set(key, { until: t + 15 * MINUTE, out });
      out.catch(() => answered.delete(key)); // refused: next time it is looked at afresh
    }
    return answered.get(key).out;
  };

  const handle = async (req) => {
    const ctx = context(req);
    try {
      const { route, params } = match(req.method, req.path);
      if (!route.raw && (typeof ctx.body !== 'object' || Array.isArray(ctx.body))) throw new Fail(400, 'invalid');
      ctx.user = await auth.userOf(ctx, req.token);
      if (!route.open) {
        if (!ctx.user) throw new Fail(401, 'signed_out');
        if ((route.role && route.role !== ctx.user.role) || (route.admin && !ctx.user.admin)) throw new Fail(403, 'forbidden');
      }
      const key =
        typeof req.once === 'string' && ctx.user && req.method !== 'GET' && `${ctx.user.id} ${req.method} ${req.path} ${req.once}`;
      const out = await (key ? once(key, () => route.run(ctx, params)) : route.run(ctx, params));
      return route.file ? { status: 200, ...out, session: ctx.session } : { status: 200, json: out, session: ctx.session };
    } catch (err) {
      if (err instanceof Fail) return { status: err.status, json: { error: err.code, ...err.extra }, session: ctx.session };
      log(err);
      return { status: 500, json: { error: 'server' } };
    }
  };

  /** Throws away what is no longer needed: old sessions and links, and files nothing refers to. */
  const cleanUp = async () => {
    const t = now();
    db.run('DELETE FROM sessions WHERE expires_at < ?', t);
    db.run('DELETE FROM invites WHERE expires_at < ?', t);
    db.run('DELETE FROM attempts WHERE until < ?', t);
    const orphans = db.all(
      `WITH used AS (SELECT file_id AS id FROM submissions UNION ALL SELECT file_id FROM materials
                     UNION ALL SELECT json_extract(review, '$.voice.file_id') FROM submissions
                     UNION ALL SELECT json_extract(draft, '$.voice.file_id') FROM submissions)
       SELECT id FROM files WHERE created_at < ? AND id NOT IN (SELECT id FROM used WHERE id IS NOT NULL)`,
      t - DAY,
    );
    for (const { id } of orphans) {
      db.run('DELETE FROM files WHERE id = ?', id);
      await files.drop(id);
    }
    return orphans.length;
  };

  /** The head teacher's account, made on the first start, and a link that opens it while it has no password. */
  const firstLink = async () => {
    const ctx = context({});
    let head = db.get("SELECT * FROM users WHERE role = 'teacher' AND admin = 1 ORDER BY created_at LIMIT 1");
    if (!head) {
      db.run("INSERT INTO users (id, role, admin, name, created_at) VALUES ('head', 'teacher', 1, '', ?)", ctx.now);
      head = db.get("SELECT * FROM users WHERE id = 'head'");
    }
    return head.password ? null : auth.createInvite(ctx, head);
  };

  /** A link that sets a new password for whoever signs in with `login`. For the server's owner, not for the web. */
  const resetLink = async (login) => {
    const user = db.get('SELECT * FROM users WHERE login = ?', login);
    return user ? auth.createInvite(context({}), user) : null;
  };

  /** The id of the signed-in person behind a cookie, or null. For the server, before it takes in a large file. */
  const whoIs = async (token) => (await auth.holderOf(context({}), token))?.id ?? null;

  /** Opens a session without a password: the demo's way in. Never offered over the web. */
  const enter = async (userId) => {
    const ctx = context({});
    await auth.startSession(ctx, userId);
    return ctx.session.token;
  };

  return { handle, cleanUp, firstLink, resetLink, whoIs, enter };
};
