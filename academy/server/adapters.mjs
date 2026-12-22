/* What the core needs from Node: SQLite in a file, uploads in a folder, scrypt for passwords. */
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import { transactions } from '../core/tx.js';

export const openDatabase = (path) => {
  const raw = new DatabaseSync(path);
  raw.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000');
  const kept = new Map();
  const prepared = (sql) => {
    if (!kept.has(sql)) kept.set(sql, raw.prepare(sql));
    return kept.get(sql);
  };
  const exec = (sql) => raw.exec(sql);
  return {
    all: (sql, ...args) => prepared(sql).all(...args),
    get: (sql, ...args) => prepared(sql).get(...args),
    run: (sql, ...args) => prepared(sql).run(...args),
    exec,
    tx: transactions(exec),
    close: () => raw.close(),
  };
};

/** Uploads as plain files named by id. A file appears under its name only when it is written completely. */
export const openFiles = (dir) => {
  mkdirSync(dir, { recursive: true });
  const at = (id) => {
    if (!/^[a-z0-9]+$/.test(id)) throw new Error('bad file id');
    return join(dir, id);
  };
  return {
    put: async (id, bytes) => {
      await writeFile(at(id) + '.part', bytes);
      await rename(at(id) + '.part', at(id));
    },
    get: (id) => readFile(at(id)).catch((err) => (err.code === 'ENOENT' ? null : Promise.reject(err))),
    drop: (id) => rm(at(id), { force: true }),
  };
};

const scrypt = promisify(scryptCb);

/** `cost` is lowered only by tests, where hundreds of accounts are made. */
export const passwords = ({ cost = 2 ** 15 } = {}) => {
  const derive = (password, salt, N) => scrypt(password.normalize('NFKC'), salt, 32, { N, r: 8, p: 3, maxmem: 256 * 1024 * 1024 });
  const nobody = randomBytes(16);
  return {
    hash: async (password) => {
      const salt = randomBytes(16);
      return ['scrypt', cost, salt.toString('base64'), (await derive(password, salt, cost)).toString('base64')].join('$');
    },
    verify: async (password, stored) => {
      if (!stored) {
        await derive(password, nobody, cost); // as slow as a real check
        return false;
      }
      const [, N, salt, hash] = stored.split('$');
      return timingSafeEqual(await derive(password, Buffer.from(salt, 'base64'), Number(N)), Buffer.from(hash, 'base64'));
    },
  };
};
