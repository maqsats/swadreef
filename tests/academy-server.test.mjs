// The academy's web server over plain HTTP: cookies, headers, uploads, the built app, and its commands.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gunzipSync } from 'node:zlib';
import { MIGRATIONS } from '../academy/core/schema.js';
import { openDatabase } from '../academy/server/adapters.mjs';
import { cleanUp, DIST, PASS, startAcademy, STUDENT, TEACHER, wav } from './academy-kit.mjs';

const INDEX = fileURLToPath(new URL('../academy/server/index.mjs', import.meta.url));
const run = promisify(execFile);

let app;
before(async () => (app = await startAcademy()));
after(() => cleanUp());

/** fetch with the app's own header; `as` is a cookie. */
const call = (path, { as = '', body, header = '1', url = app.url, ...rest } = {}) =>
  fetch(url + path, {
    ...rest,
    headers: { ...(header && { 'x-academy': header }), cookie: as, ...rest.headers },
    body: body && !(body instanceof Uint8Array) && typeof body !== 'string' ? JSON.stringify(body) : body,
  });
const signIn = async (login, options) => {
  const res = await call('api/login', { method: 'POST', body: { login, password: PASS }, ...options });
  assert.equal(res.status, 200);
  return { cookie: res.headers.get('set-cookie').split(';')[0], line: res.headers.get('set-cookie') };
};

test('the session cookie is out of reach of scripts and other sites', async () => {
  const { cookie, line } = await signIn(TEACHER);
  assert.match(line, /^sw=[a-z0-9]{32}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+$/);
  assert.equal((await (await call('api/state', { as: cookie })).json()).role, 'teacher');
  const out = await call('api/logout', { method: 'POST', as: cookie });
  assert.match(out.headers.get('set-cookie'), /^sw=; .*Max-Age=0/);
  assert.equal((await (await call('api/state', { as: cookie })).json()).role, null);

  const secure = await startAcademy({ baseUrl: 'https://academy.example.com' });
  const { line: strict } = await signIn(TEACHER, { url: secure.url });
  assert.match(strict, /^__Host-sw=.*; Secure$/);
  assert.match((await fetch(secure.url)).headers.get('strict-transport-security'), /max-age=\d+/);
  secure.close();
});

test('a change needs the header only the app itself can add', async () => {
  const { cookie } = await signIn(TEACHER);
  for (const header of ['', '0']) {
    const res = await call('api/groups', { method: 'POST', as: cookie, header, body: { title: 'Evening', slots: [] } });
    assert.deepEqual([res.status, await res.json()], [403, { error: 'forbidden' }]);
  }
});

test('pages and answers carry the protective headers', async () => {
  for (const path of ['', 'api/state', 'nothing-here']) {
    const { headers } = await call(path);
    assert.equal(headers.get('x-content-type-options'), 'nosniff', path);
    assert.equal(headers.get('referrer-policy'), 'same-origin', path);
    assert.match(headers.get('content-security-policy'), /script-src 'self'.*frame-ancestors 'none'/, path);
  }
  assert.equal((await call('api/state')).headers.get('cache-control'), 'no-store');
});

test('the built app is served compressed, with hashed files kept for ever and the page always asked for', async () => {
  const page = await call('');
  const html = await page.text();
  assert.equal(page.headers.get('cache-control'), 'no-cache');
  assert.equal((await call('', { headers: { 'if-none-match': page.headers.get('etag') } })).status, 304);
  const [, js] = html.match(/src="(a\/app-[^"]+\.js)"/);
  const script = await call(js);
  assert.match(script.headers.get('cache-control'), /immutable/);
  assert.equal(script.headers.get('content-encoding'), 'gzip');
  assert.ok(!html.includes('{{'), 'template mark left');
  for (const [, file] of html.matchAll(/(?:src|href)="((?:a|img)\/[^"]+|app\.webmanifest)"/g))
    assert.equal((await call(file)).status, 200, file);
  for (const path of ['nothing-here', '..%2f..%2fpackage.json', '%E0%A4%A', 'a/', 'academy.db'])
    assert.equal((await call(path)).status, 404, path);
  assert.equal((await call('', { method: 'POST' })).status, 405);
  assert.equal(await (await call('healthz')).text(), 'ok');
});

test('nothing of the demo and no long dash is in the real build', () => {
  const all = readdirSync(DIST, { recursive: true }).filter((f) => /\.(js|css|html|webmanifest)$/.test(f));
  assert.ok(all.length > 3);
  for (const f of all) {
    const text = readFileSync(join(DIST, f), 'utf8');
    assert.ok(!text.includes('\u2014'), `${f}: long dash`);
    assert.ok(!text.includes(PASS) && !text.includes('sqlite'), `${f}: demo code`);
  }
});

test('broken requests are refused calmly and nothing is logged as a failure', async () => {
  const { cookie } = await signIn(TEACHER);
  const post = (path, body, headers) => call(path, { method: 'POST', as: cookie, body, headers });
  assert.equal((await post('api/groups', '{"title":')).status, 400);
  for (const body of ['null', '[]', '1', '"text"', '{"__proto__":{"title":"x"}}', '{"title":{"a":1},"slots":[]}']) {
    const res = await post('api/groups', body);
    assert.equal(res.status, 400, body);
  }
  for (const id of ['__proto__', 'constructor', '%00', 'a'.repeat(500), "x' OR 1=1 --"])
    assert.equal((await call('api/students/' + id, { as: cookie })).status, 404, id);
  assert.equal((await post('api/login', 'x'.repeat(300 * 1024))).status, 413);
  assert.equal((await call('api/unknown', { as: cookie })).status, 404);
  assert.equal((await call('/')).status, 404); // the address "//"
  assert.equal((await post('api/groups', '{"title":"x","slots":[[1,["10:00"]]]}')).status, 400);
  assert.equal((await post('api/password', '{"current":{"toString":1,"valueOf":1},"password":"three plain words"}')).status, 400);
  assert.deepEqual(app.errors, []);
});

test('a recording goes up and comes back only to those it belongs to; a page is never served as one', async () => {
  const [teacher, student, other] = await Promise.all([signIn(TEACHER), signIn(STUDENT), signIn('77010000003')]);
  const up = (body, name = 'reading') => call('api/files?name=' + encodeURIComponent(name), { method: 'POST', as: student.cookie, body });
  const { id } = await (await up(wav(1), 'мое чтение".wav')).json();
  const state = await (await call('api/state', { as: student.cookie })).json();
  const task = state.assignments.find((a) => a.status === 'new' && a.audio);
  assert.equal(
    (await call(`api/assignments/${task.id}/submit`, { method: 'POST', as: student.cookie, body: { file_id: id, seconds: 1, note: '' } }))
      .status,
    200,
  );
  for (const who of [teacher, student]) {
    const res = await call('api/files/' + id, { as: who.cookie });
    assert.equal(res.headers.get('content-type'), 'audio/wav');
    assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
    assert.ok(!/["\r\n]/.test(res.headers.get('content-disposition').split("''")[1]));
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), wav(1));
  }
  assert.equal((await call('api/files/' + id, { as: other.cookie })).status, 404);
  assert.equal((await call('api/files/' + id)).status, 401);
  /* the browser asks before it shows its own copy, so signing out closes that too */
  const copy = await call('api/files/' + id, { as: student.cookie });
  assert.equal(copy.headers.get('cache-control'), 'private, no-cache');
  const again = { 'if-none-match': copy.headers.get('etag') };
  assert.equal((await call('api/files/' + id, { as: student.cookie, headers: again })).status, 304);
  assert.equal((await call('api/files/' + id, { headers: again })).status, 401);
  for (const text of ['<html><script>alert(1)</script>', '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'])
    assert.equal((await up(Buffer.from(text), 'reading.wav')).status, 415);
});

test('an upload over the limit is refused, one cut off in the middle hurts nobody', async () => {
  const { cookie } = await signIn(STUDENT);
  const { hostname, port } = new URL(app.url);
  const start = (length) =>
    request({ hostname, port, path: '/api/files?name=a', method: 'POST', headers: { cookie, 'x-academy': '1', 'content-length': length } });
  const status = await new Promise((resolve, reject) => {
    const req = start(200 * 1024 * 1024);
    req.on('response', (res) => (resolve(res.statusCode), req.destroy()));
    req.on('error', reject);
    req.flushHeaders();
  });
  assert.equal(status, 413);
  await new Promise((resolve) => {
    const req = start(1000);
    req.on('error', () => {});
    req.on('close', resolve);
    req.write('half', () => req.destroy());
  });
  assert.equal((await call('healthz')).status, 200);
  assert.deepEqual(app.errors, []);
});

test('a file from a stranger is refused before it is taken in; one person cannot fill the memory', async () => {
  const { cookie } = await signIn(STUDENT);
  const { hostname, port } = new URL(app.url);
  /** Announces a file and sends only its beginning. Resolves to the answer, or null while the server waits for the rest. */
  const begin = (as) => {
    const req = request({ hostname, port, path: '/api/files?name=a', method: 'POST', headers: { cookie: as, 'x-academy': '1', 'content-length': 20 * 1024 * 1024 } }); // prettier-ignore
    const answer = new Promise((resolve) => {
      req.on('response', (res) => resolve(res.statusCode));
      req.on('error', () => resolve(0));
      setTimeout(() => resolve(null), 400);
    });
    req.write('begin');
    return { req, answer };
  };
  assert.equal(await begin('').answer, 401);
  const two = [begin(cookie), begin(cookie)];
  assert.deepEqual(await Promise.all(two.map((x) => x.answer)), [null, null]);
  assert.equal(await begin(cookie).answer, 503);
  two.forEach((x) => x.req.destroy());
  await new Promise((done) => setTimeout(done, 50));
  const res = await call('api/files?name=a', { method: 'POST', as: cookie, body: wav(1) });
  assert.equal(res.status, 200, 'the room is given back');
  assert.deepEqual(app.errors, []);
});

test('a long answer is sent compressed to who can read it', async () => {
  const { cookie } = await signIn(TEACHER);
  const ask = (path, encoding) =>
    new Promise((resolve, reject) =>
      request(app.url + path, { headers: { cookie, 'accept-encoding': encoding } }, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve({ zip: res.headers['content-encoding'], body: Buffer.concat(chunks) }));
      })
        .on('error', reject)
        .end(),
    );
  const plain = await ask('api/state', 'identity');
  const packed = await ask('api/state', 'gzip, br');
  assert.deepEqual([plain.zip, packed.zip], [undefined, 'gzip']);
  assert.ok(packed.body.length < plain.body.length / 2);
  assert.equal(JSON.parse(gunzipSync(packed.body)).role, 'teacher');
  assert.equal((await ask('api/nothing', 'gzip')).zip, undefined, 'a short one is not worth it');
});

test('a new version leaves a copy of the old database; a backup changes nothing', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'academy-test-'));
  const env = { ...process.env, DATA_DIR: dir, BASE_URL: 'https://academy.example.com' };
  const at = (name) => join(dir, name);
  const versionOf = (name) => {
    const db = openDatabase(at(name));
    const { user_version } = db.get('PRAGMA user_version');
    db.close();
    return user_version;
  };
  try {
    const db = openDatabase(at('academy.db'));
    db.exec(MIGRATIONS[0]);
    db.exec(`PRAGMA user_version = 1;
      INSERT INTO users VALUES ('t', 'teacher', 1, 'Ada Lovelace', '', '77019999999', 'secret', 1, NULL)`);
    db.close();
    await run(process.execPath, [INDEX, 'backup', at('copy.db')], { env });
    assert.deepEqual([versionOf('academy.db'), versionOf('copy.db')], [1, 1]);
    const { stdout } = await run(process.execPath, [INDEX, 'link', '77019999999'], { env });
    assert.match(stdout, /before-update-1\.db/);
    assert.deepEqual([versionOf('academy.db'), versionOf('before-update-1.db')], [MIGRATIONS.length, 1]);
    assert.ok(!(await run(process.execPath, [INDEX, 'link', '77019999999'], { env })).stdout.includes('before-update'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the program: first link, password link, backup, and a calm stop', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'academy-test-'));
  const env = { ...process.env, DATA_DIR: join(dir, 'data'), PORT: '0', BASE_URL: 'https://academy.example.com' };
  const child = spawn(process.execPath, [INDEX], { env });
  try {
    let text = '';
    const said = await new Promise((resolve, reject) => {
      child.stdout.on('data', (d) => (text += d).includes('#/join/') && resolve(text));
      child.stderr.on('data', (d) => reject(new Error(String(d))));
      child.on('exit', () => reject(new Error('stopped early: ' + text)));
    });
    const [, token] = said.match(/https:\/\/academy\.example\.com\/#\/join\/([a-z0-9]{32})\n/);
    assert.ok(token);
    const copy = join(dir, 'copy.db');
    await run(process.execPath, [INDEX, 'backup', copy], { env });
    const db = openDatabase(copy);
    assert.equal(db.get('SELECT COUNT(*) AS n FROM users').n, 1);
    db.close();
    await assert.rejects(run(process.execPath, [INDEX, 'link', '77019999999'], { env }), /Nobody signs in/);
    await assert.rejects(run(process.execPath, [INDEX, 'backup', copy], { env }), /already there/);
    const lost = { env: { ...env, DATA_DIR: join(dir, 'elsewhere') } };
    await assert.rejects(run(process.execPath, [INDEX, 'backup', join(dir, 'b.db')], lost), /No academy in/);
    assert.ok(!readdirSync(dir).includes('elsewhere'), 'nothing is made by mistake');
    const code = await new Promise((resolve) => {
      child.removeAllListeners('exit');
      child.on('exit', resolve);
      child.kill('SIGTERM');
    });
    assert.equal(code, 0);
  } finally {
    child.kill('SIGKILL');
    rmSync(dir, { recursive: true, force: true });
  }
});
