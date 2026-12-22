/*
 * The demo has no server: the very same core runs here, in the visitor's browser, on SQLite compiled to WebAssembly.
 * The database and the recordings are kept in IndexedDB, so a reload loses nothing; where a browser forbids that
 * (some private windows) they live in memory until the tab is closed. Who is signed in is remembered per tab:
 * the teacher can be open in one tab and the student in another, and each sees what the other does.
 */
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import wasm from '@sqlite.org/sqlite-wasm/sqlite3.wasm';
import { createCore } from '../core/index.js';
import { seed } from '../core/seed.js';
import { DAY, sha256 } from '../core/lib.js';
import { transactions } from '../core/tx.js';

const TOKEN = 'academy-demo-session';
const VERSION = 3; // raised when the invented people or the tables change: old copies are started anew
const FRESH = 2 * DAY; // an older copy is started anew too: its lessons and dates have all gone by

/* Where a browser forbids storage even a look at it throws, and SQLite looks */
for (const name of ['localStorage', 'sessionStorage'])
  try {
    void globalThis[name];
  } catch {
    Object.defineProperty(globalThis, name, { value: undefined, configurable: true });
  }

/* ───── a small box of values: IndexedDB, or memory when it is not allowed ───── */
const openBox = async () => {
  try {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('academy-demo', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('box');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const ask = (mode, fn) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction('box', mode);
        const req = fn(tx.objectStore('box'));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = tx.onabort = () => reject(tx.error);
      });
    await ask('readonly', (s) => s.count());
    return {
      get: (key) => ask('readonly', (s) => s.get(key)),
      set: (key, value) => ask('readwrite', (s) => s.put(value, key)),
      drop: (key) => ask('readwrite', (s) => s.delete(key)),
      clear: () => ask('readwrite', (s) => s.clear()),
    };
  } catch {
    const kept = new Map();
    return {
      get: async (key) => kept.get(key),
      set: async (key, value) => void kept.set(key, value),
      drop: async (key) => void kept.delete(key),
      clear: async () => kept.clear(),
    };
  }
};

/* ───── the database with the methods the core expects ───── */
const wrap = (sqlite3) => {
  let raw = new sqlite3.oo1.DB(':memory:');
  const { capi, wasm: heap } = sqlite3;
  const kept = new Map();
  /* the core uses ?1 more than once in a statement: values are given by their number, as in node:sqlite */
  const step = (sql, args, row) => {
    if (!kept.has(sql)) kept.set(sql, raw.prepare(sql));
    const st = kept.get(sql);
    try {
      args.forEach((v, i) => st.bind(i + 1, v));
      while (st.step()) if (row(st.get({})) === false) break;
    } finally {
      st.reset(true);
    }
  };
  const exec = (sql) => raw.exec(sql);
  const forget = () => {
    kept.forEach((st) => st.finalize());
    kept.clear();
  };
  return {
    all: (sql, ...args) => {
      const out = [];
      step(sql, args, (r) => void out.push(r));
      return out;
    },
    get: (sql, ...args) => {
      let out;
      step(sql, args, (r) => ((out = r), false));
      return out;
    },
    run: (sql, ...args) => {
      step(sql, args, () => {});
      return { changes: raw.changes() };
    },
    exec,
    tx: transactions(exec),
    /** Grows with every changed row. */
    changes: () => raw.changes(true),
    bytes: () => capi.sqlite3_js_db_export(raw),
    load: (bytes) => {
      forget();
      const p = heap.allocFromTypedArray(bytes);
      const flags = capi.SQLITE_DESERIALIZE_FREEONCLOSE | capi.SQLITE_DESERIALIZE_RESIZEABLE;
      raw.checkRc(capi.sqlite3_deserialize(raw.pointer, 'main', p, bytes.length, bytes.length, flags));
    },
    /** An empty one instead of a damaged one, in which nothing works any more. */
    renew: () => {
      forget();
      raw.close();
      raw = new sqlite3.oo1.DB(':memory:');
    },
  };
};

/* A demo password protects nobody: a plain hash is enough and quick */
const passwords = {
  hash: (password) => sha256('demo:' + password),
  verify: async (password, stored) => (await sha256('demo:' + password)) === stored,
};

const session = {
  get: () => {
    try {
      return session.kept ?? sessionStorage.getItem(TOKEN);
    } catch {
      return null;
    }
  },
  set: (token) => {
    session.kept = token;
    try {
      if (token) sessionStorage.setItem(TOKEN, token);
      else sessionStorage.removeItem(TOKEN);
    } catch {
      /* remembered above, for this page only */
    }
  },
  kept: null,
};

/* Requests go one at a time, also between tabs, so two tabs never overwrite each other */
let queue = Promise.resolve();
const alone = async (fn) => {
  let began = false;
  try {
    if (navigator.locks) return await navigator.locks.request('academy-demo', () => ((began = true), fn()));
  } catch (err) {
    if (began) throw err; // otherwise the lock was refused, together with the storage: this tab is alone anyway
  }
  const out = queue.then(fn);
  queue = out.catch(() => {});
  return out;
};

let ready; // { db, core, box }
let copy = {}; // what this tab has in memory: { seen, lang, born, untouched }

const save = async (what = {}) => {
  copy = { ...copy, ...what, seen: `${VERSION}:${Date.now()}:${Math.random()}` };
  await ready.box.set('db', { ...copy, bytes: ready.db.bytes() });
};
const start = async (lang) => {
  const { db, files, box } = ready;
  await box.clear();
  db.exec(`PRAGMA foreign_keys = OFF; ${db.all("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").map((x) => `DROP TABLE "${x.name}";`).join(' ')} PRAGMA user_version = 0;`); // prettier-ignore
  ready.core = createCore({ db, files, passwords, log: console.error });
  await seed({ db, files, passwords, now: Date.now(), lang });
  await save({ lang, born: Date.now(), untouched: true });
};
/** Takes over what another tab has changed. */
const catchUp = async (oldest = 0) => {
  const kept = await ready.box.get('db');
  if (!kept?.seen.startsWith(VERSION + ':') || kept.born < oldest) return start(document.documentElement.lang);
  if (kept.seen === copy.seen) return;
  const { bytes, ...what } = kept;
  ready.db.load(bytes);
  copy = what;
};

let connecting = null;
export const connect = () =>
  (connecting ??= open().catch((err) => {
    connecting = null;
    throw err;
  }));
const open = async () => {
  const [sqlite3, box] = await Promise.all([
    sqlite3InitModule({ locateFile: () => new URL(wasm, import.meta.url).href, print: () => {}, printErr: console.error }),
    openBox(),
  ]);
  const files = {
    put: (id, bytes) => box.set('file:' + id, bytes),
    get: async (id) => (await box.get('file:' + id)) ?? null,
    drop: (id) => box.drop('file:' + id),
  };
  const db = wrap(sqlite3);
  ready = { db, files, box };
  await alone(async () => {
    try {
      await catchUp(Date.now() - FRESH);
      ready.core ??= createCore({ db, files, passwords, log: console.error });
      db.get('SELECT COUNT(*) FROM users'); // a damaged copy shows itself only when it is read
    } catch {
      /* ... and is no reason to stay closed */
      db.renew();
      await start(document.documentElement.lang);
    }
  });
  return { send };
};

/* Coming in and going out changes nothing in the academy itself */
const DOORS = ['/login', '/logout', '/logout-others'];

export const send = async (method, path, { body, bytes } = {}) => {
  const url = new URL(path, 'http://demo');
  const raw = bytes && new Uint8Array(await bytes.arrayBuffer());
  return alone(async () => {
    await catchUp();
    const before = ready.db.changes();
    const out = await ready.core.handle({
      method,
      path: url.pathname,
      query: Object.fromEntries(url.searchParams),
      body: body && JSON.parse(JSON.stringify(body)),
      bytes: raw,
      token: session.get(),
      ip: 'demo',
    });
    if (out.session) session.set(out.session.token);
    /* reading may write as well: the coming lessons are made when somebody looks */
    if (ready.db.changes() !== before)
      await save(method === 'GET' || out.status !== 200 || DOORS.includes(url.pathname) ? {} : { untouched: false });
    return out.file ? { status: 200, blob: new Blob([out.bytes], { type: out.file.type }) } : out;
  });
};

/** Comes in as the invented teacher or student. False when the visitor has sent everybody of that kind to the archive. */
export const enter = async (role) => {
  await connect();
  return alone(async () => {
    await catchUp();
    const who = ready.db.get(
      "SELECT id FROM users WHERE role = ? AND archived_at IS NULL AND password IS NOT NULL ORDER BY id IN ('t1', 's1') DESC LIMIT 1",
      role,
    );
    if (!who) return false;
    session.set(await ready.core.enter(who.id));
    await save();
    return true;
  });
};

/** The visitor has changed the language. While the academy is as it was made, its people change theirs too. */
export const speak = async (lang) => {
  await connect();
  return alone(async () => {
    await catchUp();
    if (!copy.untouched || copy.lang === lang) return false;
    const sessions = ready.db.all('SELECT * FROM sessions'); // who is signed in, in this tab and others, stays so
    await start(lang);
    for (const x of sessions)
      ready.db.run('INSERT INTO sessions VALUES (?, ?, ?, ?, ?)', x.id, x.user_id, x.created_at, x.seen_at, x.expires_at);
    await save();
    return true;
  });
};

/** Forgets everything done in the demo. Everybody is signed out. */
export const reset = (lang) =>
  alone(async () => {
    session.set(null);
    await start(lang);
  });
