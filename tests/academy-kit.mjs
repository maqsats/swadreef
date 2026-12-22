// What the academy's tests share: a real server on a free port with a throwaway database, people signed in, a browser.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { createCore } from '../academy/core/index.js';
import { DEMO_PASSWORD, seed } from '../academy/core/seed.js';
import { openDatabase, passwords } from '../academy/server/adapters.mjs';
import { createWeb } from '../academy/server/http.mjs';

export const DIST = fileURLToPath(new URL('../academy/dist/', import.meta.url));
export const DEMO_DIST = fileURLToPath(new URL('../academy/dist-demo/', import.meta.url));
export const PASS = DEMO_PASSWORD;
export const TEACHER = '77010000001';
export const STUDENT = '77010000002';
/** Wednesday 11 March 2026, 10:20 in Astana. The app follows the server's clock, so every run sees the same day. */
export const NOW = Date.UTC(2026, 2, 11, 5, 20);
export const HOUR = 36e5;
export const SIZES = {
  tiny: { width: 320, height: 640 },
  phone: { width: 390, height: 844 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 860 },
};

export const memoryFiles = () => {
  const kept = new Map();
  return {
    kept,
    put: async (id, bytes) => void kept.set(id, bytes),
    get: async (id) => kept.get(id) ?? null,
    drop: async (id) => void kept.delete(id),
  };
};

const running = new Set();
/** people: fill it with the invented academy; otherwise it is empty, with a link for the head teacher in `first`. */
export const startAcademy = async ({ people = true, lang = 'ru', ...web } = {}) => {
  assert.ok(existsSync(DIST + 'index.html'), 'academy/dist is missing: run npm run academy:build first');
  const db = openDatabase(':memory:');
  const files = memoryFiles();
  const fast = passwords({ cost: 2 });
  const errors = [];
  let shift = NOW - Date.now();
  const now = () => Date.now() + shift;
  const core = createCore({ db, files, passwords: fast, now, log: (e) => errors.push(e) });
  if (people) await seed({ db, files, passwords: fast, now: now(), lang });
  const server = createWeb({ core, dist: DIST, baseUrl: 'http://127.0.0.1', log: (e) => errors.push(e), ...web });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const close = () => {
    if (!running.delete(close)) return;
    server.close();
    server.closeAllConnections();
    db.close();
  };
  running.add(close);
  return {
    url,
    db,
    core,
    files,
    errors,
    now,
    first: people ? null : `${url}#/join/${await core.firstLink()}`,
    /** Time passes. */
    later: (ms) => (shift += ms),
    close,
  };
};

/** For after(): a failed test leaves its server and pages open, and they would keep the run from ending. */
export const cleanUp = async (browser) => {
  await browser?.close();
  for (const close of [...running]) close();
};

export const launch = () =>
  chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  });

/**
 * A person with a browser of her own. `login` signs her in at once, without the form.
 * Whatever goes wrong on the page lands in `errors`; `done()` closes the browser and fails if there was anything.
 */
export const visitor = async (browser, url, { login, hash = '', size = 'desktop', lang = 'ru', zone = 'Asia/Tashkent', ...more } = {}) => {
  const viewport = SIZES[size];
  const phone = viewport.width < 768;
  const ctx = await browser.newContext({
    viewport,
    isMobile: phone,
    hasTouch: phone,
    timezoneId: zone,
    reducedMotion: 'reduce',
    permissions: ['microphone', 'clipboard-read', 'clipboard-write'],
    ...more,
  });
  ctx.setDefaultTimeout(6000);
  await ctx.addInitScript((l) => localStorage.setItem('sw-lang', l), lang);
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  if (login) {
    const res = await ctx.request.post(url + 'api/login', { headers: { 'x-academy': '1' }, data: { login, password: PASS } });
    assert.equal(res.status(), 200, 'sign in ' + login);
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('script: ' + e.message));
  page.on('console', (m) => {
    /* a computer without a graphics card (CI) tells how slowly it draws the 3D model: no fault of the page */
    if (m.text().includes('GL Driver Message (OpenGL, Performance')) return;
    if (['error', 'warning'].includes(m.type())) errors.push(`console: ${m.text()} ${m.location().url}`);
  });
  await page.goto(url + hash);
  await page.locator('h1').first().waitFor();
  const seen = async (text) => void (await page.locator('.toast', { hasText: text }).waitFor());
  return Object.assign(page, {
    errors,
    go: async (path) => {
      await page.evaluate((h) => (location.hash = '#/' + h), path);
      await page.locator(`main h1`).waitFor();
    },
    button: (name, exact = false) => page.getByRole('button', { name, exact }),
    link: (name) => page.getByRole('link', { name }),
    dialog: page.locator('dialog[open]'),
    toast: seen,
    state: () => page.evaluate(() => fetch('api/state').then((r) => r.json())),
    /** What the other person did shows up when she comes back to the tab. */
    look: async () => {
      const answer = page.waitForResponse(/api\/state$/);
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await answer;
    },
    sideways: () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    done: async (allowed = null) => {
      await ctx.close();
      assert.deepEqual(allowed ? errors.filter((e) => !allowed.test(e)) : errors, []);
    },
  });
};

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
/** Everything axe has to say about the page, one line for each element. */
export const axe = async (page) => {
  if (!(await page.evaluate(() => Boolean(window.axe)))) await page.evaluate(axeSource);
  /* colours are measured once they have stopped changing */
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished),
    ),
  );
  const found = await page.evaluate(() =>
    window.axe.run(document, { preload: false, runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }),
  );
  return found.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} (${n.any[0]?.message ?? v.help})`));
};

/** A quiet WAV file of so many seconds. */
export const wav = (seconds) => {
  const n = seconds * 8000;
  const b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24);
  b.writeUInt32LE(8000, 28);
  b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34);
  b.write('data', 36);
  b.writeUInt32LE(n, 40);
  return b;
};
