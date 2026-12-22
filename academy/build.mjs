/*
 * Builds the academy's app.
 *   node academy/build.mjs         academy/dist: the app for academy/server
 *   node academy/build.mjs --demo  academy/dist-demo: the same app that needs no server, everything runs in the browser
 *                                  (GitHub Pages shows this one)
 *
 *   index.html           asked for on every visit; everything it names has a hash in its address
 *   a/                   scripts, styles and SQLite for the demo: names change with their content, cached for ever
 *   img/, *.json         pictures and models of the 3D viewer, icons
 * The look comes from the landing (tokens, glass, base layout); the 3D mouth viewer is the one of the full site.
 */
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, transform } from 'esbuild';
import { DATA } from '../site/js/content/site.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const DEMO = process.argv.includes('--demo');
const OUT = join(HERE, DEMO ? 'dist-demo' : 'dist');
const SITE = join(ROOT, 'site');
const LANDING = join(ROOT, 'landing', 'src');
const LONG_DASH = '\u2014';
const TARGET = ['es2022', 'safari16.4', 'chrome111', 'firefox115'];

const read = (p) => readFile(p, 'utf8');

/* House style: a plain dash instead of the long one, in everything people read */
for (const dir of ['src', 'core', 'demo'])
  for (const name of await readdir(join(HERE, dir)))
    if (/\.(js|css|html)$/.test(name) && (await read(join(HERE, dir, name))).includes(LONG_DASH))
      throw new Error(`academy/${dir}/${name}: long dash found, use a plain one`);

await rm(OUT, { recursive: true, force: true });
await mkdir(join(OUT, 'a'), { recursive: true });

/* Fonts are served from here: a slow or blocked font service does not hold the page up, and nobody else learns who opens it */
const fonts = {};
const fontFaces = async (css, family, subsets) => {
  const from = join(ROOT, 'node_modules', css);
  const faces = [];
  for (const [face] of (await read(from)).matchAll(/@font-face \{[^}]+\}/g)) {
    const [, file] = face.match(/url\((\.\/files\/[^)]+\.woff2)\)/);
    const subset = subsets.find((x) => basename(file).includes(`-${x}-${/\d00-normal|wght/.exec(file)[0]}`));
    if (!subset) continue;
    const bytes = await readFile(join(dirname(from), file));
    const name = `${basename(file, '.woff2')}-${createHash('sha256').update(bytes).digest('hex').slice(0, 8)}.woff2`;
    await writeFile(join(OUT, 'a', name), bytes);
    fonts[`${family} ${subset}`] = `a/${name}`;
    faces.push(
      face.replace(/font-family: [^;]+;/, `font-family: "${family}";`).replace(/src: [^;]+;/, `src: url("${name}") format("woff2");`),
    );
  }
  if (faces.length !== subsets.length) throw new Error(`${css}: expected the subsets ${subsets.join(', ')}`);
  return faces.join('\n');
};

/* Styles: the landing's material, the viewer's block of the full site, then the app's own */
const lessons = await read(join(SITE, 'css', 'lessons.css'));
const viewerCss = lessons.slice(lessons.indexOf('/* ───── 3D makhraj viewer ───── */'));
if (!viewerCss.startsWith('/*')) throw new Error('viewer styles not found in site/css/lessons.css');
const styles = [
  await fontFaces('@fontsource-variable/onest/index.css', 'Onest', ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext']),
  await fontFaces('@fontsource/amiri/400.css', 'Amiri', ['latin', 'arabic']),
  await read(join(LANDING, 'css', 'tokens.css')),
  await read(join(LANDING, 'css', 'glass.css')),
  await read(join(LANDING, 'css', 'layout.css')),
  viewerCss,
  await read(join(HERE, 'src', 'academy.css')),
].join('\n');
const css = (await transform(styles, { loader: 'css', minify: true, target: TARGET })).code;
const cssName = `a/app-${createHash('sha256').update(css).digest('hex').slice(0, 10)}.css`;
await writeFile(join(OUT, cssName), css);

const { metafile } = await build({
  entryPoints: { app: join(HERE, 'src', 'main.js') },
  outdir: join(OUT, 'a'),
  bundle: true,
  splitting: true,
  format: 'esm',
  minify: true,
  target: TARGET,
  entryNames: '[name]-[hash]',
  chunkNames: '[name]-[hash]',
  assetNames: '[name]-[hash]',
  loader: { '.wasm': 'file' },
  /* the phone comes from the full site's data, without the rest of it */
  define: { DEMO: String(DEMO), ACADEMY_PHONE: JSON.stringify(DATA.phone) },
  legalComments: 'none',
  metafile: true,
  logLevel: 'warning',
});
const made = (name) => 'a/' + basename(Object.keys(metafile.outputs).find((f) => name.test(basename(f))));
const js = made(/^app-.+\.js$/);
/* the demo's database is asked for together with the page and not after the script has started: seconds on a slow phone */
const text = ['Onest cyrillic', 'Onest latin']
  .map((f) => `<link rel="preload" href="${fonts[f]}" as="font" type="font/woff2" crossorigin>\n`)
  .join('');
const preload = DEMO
  ? `<link rel="modulepreload" href="${made(/^transport-.+\.js$/)}">\n<link rel="preload" href="${made(/\.wasm$/)}" as="fetch" type="application/wasm" crossorigin>\n`
  : '';

for (const f of ['mouth.json', 'front.json']) await cp(join(SITE, f), join(OUT, f));
for (const f of ['mouth.webp', 'throat.webp', 'anat.webp', 'tongue.webp', 'favicon.svg'])
  await cp(join(SITE, 'img', f), join(OUT, 'img', f));
await cp(join(LANDING, 'img', 'h-madina.webp'), join(OUT, 'img', 'door.webp'));
await cp(join(HERE, 'src', 'img'), join(OUT, 'img'), { recursive: true });

await writeFile(
  join(OUT, 'app.webmanifest'),
  JSON.stringify({
    name: 'Swadreef Academy',
    short_name: 'Swadreef',
    lang: 'ru',
    start_url: './',
    scope: './',
    display: 'standalone',
    background_color: '#eef2f6',
    theme_color: '#eef2f6',
    icons: [192, 512].flatMap((n) => [
      { src: `img/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'any' },
      { src: `img/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose: 'maskable' },
    ]),
  }),
);
const description = DEMO
  ? 'Демо кабинета Swadreef Academy: уроки, задания с записью чтения, 3D-модель махраджей и паспорт чтения для ученицы; расписание, ученицы и разбор записей для устазы.'
  : 'Кабинет Swadreef Academy: уроки, задания, разборы чтения и материалы.';
const html = (await read(join(HERE, 'src', 'index.html')))
  .replace('{{description}}', description)
  .replace('{{css}}', cssName)
  .replaceAll('{{js}}', js)
  .replace('{{preload}}', text + preload);
await writeFile(join(OUT, 'index.html'), html);

console.log(`academy built: ${OUT}`);
