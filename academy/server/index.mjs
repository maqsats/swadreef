/*
 * The academy server. Configuration comes from the environment:
 *   PORT         8775
 *   HOST         127.0.0.1 (0.0.0.0 in the Docker image)
 *   BASE_URL     the public address, for example https://academy.swadreef.com (invitation links and secure cookies need it)
 *   DATA_DIR     academy/data: the database and the uploads. Back this folder up.
 *   TRUST_PROXY  1 when a reverse proxy in front sets X-Forwarded-For
 *
 *   node academy/server/index.mjs                run
 *   node academy/server/index.mjs --demo         run with invented people in a throwaway database
 *   node academy/server/index.mjs link <login>   print a link that sets a new password (a teacher forgot hers)
 *   node academy/server/index.mjs backup <file>  copy the database safely while the server runs
 *
 * A new version may have to change the database. It first leaves a copy of the old one in DATA_DIR: before-update-<version>.db
 */
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCore } from '../core/index.js';
import { login as loginOf } from '../core/lib.js';
import { outdated } from '../core/schema.js';
import { DEMO_PASSWORD, seed } from '../core/seed.js';
import { openDatabase, openFiles, passwords } from './adapters.mjs';
import { createWeb } from './http.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const { env } = process;
const args = process.argv.slice(2);
const DEMO = args.includes('--demo');
const PORT = Number(env.PORT || 8775);
const HOST = env.HOST || '127.0.0.1';
const BASE_URL = (env.BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const DATA = DEMO ? mkdtempSync(join(tmpdir(), 'academy-demo-')) : resolve(env.DATA_DIR || join(HERE, '..', 'data'));

const giveUp = (text) => {
  console.error(text);
  process.exit(1);
};
if (['link', 'backup'].includes(args[0])) {
  if (!args[1]) giveUp(`Usage: node academy/server/index.mjs ${args[0]} ${args[0] === 'link' ? '<phone or email>' : '<file>'}`);
  /* a forgotten DATA_DIR must not end in a copy of an empty academy */
  if (!existsSync(join(DATA, 'academy.db'))) giveUp(`No academy in ${DATA}. Is DATA_DIR the same as for the server?`);
  if (args[0] === 'backup' && existsSync(args[1])) giveUp(`${resolve(args[1])} is already there. Choose another name.`);
}

mkdirSync(DATA, { recursive: true });
const db = openDatabase(join(DATA, 'academy.db'));
const copyTo = (path) => db.run('VACUUM INTO ?', path);

/* before anything else is done with the database: the copy is of what is there, whatever version this program is */
if (args[0] === 'backup') {
  copyTo(resolve(args[1]));
  console.log(`Database copied to ${resolve(args[1])}. Copy ${join(DATA, 'files')} as well: the recordings are there.`);
  process.exit(0);
}
const old = outdated(db);
if (old) {
  const copy = join(DATA, `before-update-${old}.db`);
  if (!existsSync(copy)) copyTo(copy);
  console.log(`The database is brought up to date. As it was before: ${copy}`);
}

const files = openFiles(join(DATA, 'files'));
const core = createCore({ db, files, passwords: passwords(), log: console.error });
const linkFor = (token) => `${BASE_URL}/#/join/${token}`;

if (args[0] === 'link') {
  const token = await core.resetLink(loginOf(args[1]));
  if (!token) giveUp(`Nobody signs in with "${args[1]}"`);
  console.log(linkFor(token));
  process.exit(0);
}

const people = DEMO ? await seed({ db, files, passwords: passwords(), now: Date.now() }) : null;
const server = createWeb({ core, dist: join(HERE, '..', 'dist'), baseUrl: BASE_URL, trustProxy: env.TRUST_PROXY === '1' });
server.listen(PORT, HOST, async () => {
  console.log(`Academy: ${BASE_URL}`);
  if (people) return console.log(`Demo. Teacher: ${people.teacher}, student: ${people.student}, password: ${DEMO_PASSWORD}`);
  const token = await core.firstLink();
  if (token) console.log(`\nNobody has signed in yet. Open this link to create the head teacher's account:\n\n  ${linkFor(token)}\n`);
});

const sweep = () => core.cleanUp().catch(console.error);
sweep();
setInterval(sweep, 6 * 36e5).unref();

const stop = () => {
  server.close(() => {
    db.close();
    process.exit(0);
  });
  server.closeIdleConnections();
  setTimeout(() => process.exit(0), 5000).unref();
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
