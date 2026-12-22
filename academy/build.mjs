/*
 * Builds the demo cabinet (student and teacher) into academy/dist, ready for its own address such as academy.swadreef.com.
 *   node academy/build.mjs             the site
 *   node academy/build.mjs --artifact  the same, with the search description a Claude artifact needs (academy/dist-artifact)
 * The look comes from the landing (tokens, glass, base layout); the 3D mouth viewer is the one of the full site, copied as is.
 */
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const ARTIFACT = process.argv.includes('--artifact');
const OUT = join(HERE, ARTIFACT ? 'dist-artifact' : 'dist');
const SITE = join(ROOT, 'site');
const LANDING = join(ROOT, 'landing', 'src');
const LONG_DASH = '\u2014';

const read = (p) => readFile(p, 'utf8');
const hash = (s) => createHash('sha1').update(s).digest('hex').slice(0, 8);

await rm(OUT, { recursive: true, force: true });
await mkdir(join(OUT, 'assets'), { recursive: true });

/* Styles: the landing's material, then the cabinet's own, then the viewer's block of the full site */
const lessons = await read(join(SITE, 'css', 'lessons.css'));
const viewerCss = lessons.slice(lessons.indexOf('/* ───── 3D makhraj viewer ───── */'));
if (!viewerCss.startsWith('/*')) throw new Error('viewer styles not found in site/css/lessons.css');
const css = [
  await read(join(LANDING, 'css', 'tokens.css')),
  await read(join(LANDING, 'css', 'glass.css')),
  await read(join(LANDING, 'css', 'layout.css')),
  viewerCss,
  await read(join(HERE, 'src', 'academy.css')),
].join('\n');
await writeFile(join(OUT, 'assets', 'academy.css'), css);

/* Scripts: the cabinet, plus the viewer and what it needs from the full site */
const scripts = [
  'i18n.js',
  'ui.js',
  'content/makhraj.js',
  'features/makhraj-viewer.js',
  'engine/gestures.js',
  'engine/model-mouth.js',
  'engine/model-front.js',
  'engine/zoom-bus.js',
];
for (const f of scripts) await cp(join(SITE, 'js', f), join(OUT, 'js', f));
for (const f of ['app.js', 'data.js']) await cp(join(HERE, 'src', f), join(OUT, f));
for (const f of ['mouth.json', 'front.json']) await cp(join(SITE, f), join(OUT, f));
for (const f of ['mouth.webp', 'throat.webp', 'anat.webp', 'tongue.webp', 'favicon.svg'])
  await cp(join(SITE, 'img', f), join(OUT, 'img', f));

const app = (await read(join(HERE, 'src', 'app.js'))) + (await read(join(HERE, 'src', 'data.js')));
const SEARCH =
  "Demo cabinet of Swadreef Academy, a women's online Quran academy, in Russian and Kazakh. Student view: next lesson, homework with steps, a 3D model of the mouth and throat showing where each Arabic letter is pronounced, a reading passport and lesson files. Teacher view: upcoming lessons, reading recordings to review with marks and a comment, students and their progress. All people and records are invented.";
let html = (await read(join(HERE, 'src', 'index.html')))
  .replace('{{search}}', ARTIFACT ? `<meta name="claude:search" content="${SEARCH.replace(/"/g, '&quot;')}">\n` : '')
  .replace('{{css}}', hash(css))
  .replace('{{js}}', hash(app));
await writeFile(join(OUT, 'index.html'), html);

for (const [name, text] of [
  ['index.html', html],
  ['app.js + data.js', app],
  ['academy.css', await read(join(HERE, 'src', 'academy.css'))],
])
  if (text.includes(LONG_DASH)) throw new Error(`${name}: long dash found, use a plain one`);

console.log(`academy built: ${OUT}`);
