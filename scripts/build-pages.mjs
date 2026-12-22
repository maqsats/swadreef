/*
 * Puts together what GitHub Pages serves, into _site/:
 *   /           the landing
 *   /academy/   the demo of the academy app: it runs in the visitor's browser and needs no server
 * Run: SITE_URL=https://<user>.github.io/<repo>/ node scripts/build-pages.mjs   (the workflow passes the address)
 */
import { execFileSync } from 'node:child_process';
import { cp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, '_site');
const run = (script, ...args) => execFileSync(process.execPath, [join(ROOT, script), ...args], { stdio: 'inherit' });

run('landing/build.mjs');
run('academy/build.mjs', '--demo');
await rm(OUT, { recursive: true, force: true });
await cp(join(ROOT, 'landing', 'dist'), OUT, { recursive: true });
await cp(join(ROOT, 'academy', 'dist-demo'), join(OUT, 'academy'), { recursive: true });
console.log('pages built:', OUT);
