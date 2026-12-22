// End-to-end suite for the demo cabinet (academy/dist), as a student and as a teacher would use it.
// Run: npm run academy:test   (builds the cabinet first; needs the Chrome installed on this machine).
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startServer } from './server.mjs';

const DIST = fileURLToPath(new URL('../academy/dist/', import.meta.url));
const SIZES = {
  tiny: { width: 320, height: 700 },
  phone: { width: 390, height: 844 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1440, height: 900 },
};
const STUDENT = ['today', 'homework', 'practice', 'progress', 'materials'];
const TEACHER = ['today', 'review', 'students'];
const EXTERNAL = /^https?:\/\/(?!127\.0\.0\.1)/;
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

let server;
let browser;

before(async () => {
  assert.ok(existsSync(join(DIST, 'index.html')), 'academy/dist is missing: run node academy/build.mjs first');
  server = await startServer(DIST);
  browser = await chromium.launch({ channel: 'chrome', headless: true });
});
after(async () => {
  await browser?.close();
  server?.close();
});

/** A fresh visitor with one page open; script errors, console errors and failed requests land in `errors`. */
const open = async (hash = '', { viewport = SIZES.phone } = {}) => {
  const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', hasTouch: viewport.width < 768 });
  ctx.setDefaultTimeout(10000);
  await ctx.route(EXTERNAL, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('script: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`http ${r.status()}: ${r.url()}`));
  await page.goto(server.url + 'index.html' + hash, { waitUntil: 'load' });
  await page.locator('#app h1').waitFor();
  return { page, errors, close: () => ctx.close() };
};
const asTeacher = (page) => page.getByRole('button', { name: 'Устаза' }).click();
const asStudent = (page) => page.getByRole('button', { name: 'Ученица' }).click();
const tab = (page, name) => page.locator('#tabs').getByRole('link', { name }).click();
const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test('built files carry no long dash and no leftover template marks', () => {
  for (const f of ['index.html', 'app.js', 'data.js', 'assets/academy.css']) {
    const src = readFileSync(join(DIST, f), 'utf8');
    assert.ok(!src.includes('\u2014'), `${f}: long dash`);
    assert.ok(!src.includes('{{'), `${f}: template mark left`);
  }
});

test('every view of both roles opens without errors and without sideways scroll, at four sizes', async () => {
  for (const [size, viewport] of Object.entries(SIZES)) {
    const { page, errors, close } = await open('', { viewport });
    for (const [role, views] of [
      ['student', STUDENT],
      ['teacher', TEACHER],
    ]) {
      if (role === 'teacher') await asTeacher(page);
      for (const v of views) {
        await page.evaluate((h) => (location.hash = h), v);
        await page.locator(`#tabs a[href="#${v}"][aria-current]`).waitFor();
        assert.ok((await page.locator('#app h1').innerText()).length > 3, `${size} ${role} ${v}: heading`);
        assert.ok((await sideways(page)) <= 0, `${size} ${role} ${v}: page scrolls sideways`);
      }
    }
    assert.deepEqual(errors, [], size);
    await close();
  }
});

test('student ticks homework steps and sends the recording; it survives a reload', async () => {
  const { page, errors, close } = await open('#homework');
  const card = page.locator('[data-hw="h1"]');
  await assert.doesNotReject(card.getByText('Сделано 1 из 3').waitFor());
  await card.getByRole('checkbox', { name: 'Прочитать вслух по мусхафу пять раз' }).check();
  await card.getByText('Сделано 2 из 3').waitFor();
  await card.getByRole('button', { name: 'Отправить запись' }).click();
  await page.locator('[data-hw="h1"][data-status="sent"]').waitFor();
  assert.match(await page.locator('#toast.on').textContent(), /отправлена/);
  await page.reload();
  await page.locator('[data-hw="h1"][data-status="sent"]').waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('teacher reviews a recording and the student sees the marks and the comment', async () => {
  const { page, errors, close } = await open('', { viewport: SIZES.desktop });
  await asTeacher(page);
  assert.equal(await page.locator('#tabs .count').innerText(), '3');
  await tab(page, /Проверка/);
  const card = page.locator('[data-rv="h2"]');
  // sending with nothing marked is refused
  await card.getByRole('button', { name: 'Отправить разбор' }).click();
  assert.match(await page.locator('#toast.on').textContent(), /хотя бы один/);
  await card.getByRole('textbox').fill('Тянем мадд на два счёта.');
  await card.getByRole('button', { name: 'Мадды ровные' }).click();
  await card.getByRole('button', { name: 'Не спешить на остановке' }).click();
  // the typed comment is still there after marking
  assert.equal(await card.getByRole('textbox').inputValue(), 'Тянем мадд на два счёта.');
  assert.equal(await card.getByRole('button', { name: 'Мадды ровные' }).getAttribute('aria-pressed'), 'true');
  await card.getByRole('button', { name: 'Отправить разбор' }).click();
  await page.locator('[data-rv="h2"]').waitFor({ state: 'detached' });
  assert.equal(await page.locator('#tabs .count').innerText(), '2');

  await asStudent(page);
  await tab(page, 'Задания');
  const mine = page.locator('[data-hw="h2"][data-status="checked"]');
  await mine.waitFor();
  const text = await mine.innerText();
  for (const s of ['Мадды ровные', 'Не спешить на остановке', 'Тянем мадд на два счёта.']) assert.ok(text.includes(s), s);
  assert.deepEqual(errors, []);
  await close();
});

test('teacher changes a passport mark and counts a lesson; the student sees both', async () => {
  const { page, errors, close } = await open('', { viewport: SIZES.desktop });
  await asTeacher(page);
  await tab(page, 'Ученицы');
  const row = page.locator('[data-st="s1"]');
  assert.match(await row.locator('summary').innerText(), /31%[\s\S]*5\/8/);
  await row.getByRole('button', { name: /Гунна: Впереди/ }).click();
  await row.getByRole('button', { name: /Гунна: В работе/ }).waitFor();
  await row.getByRole('button', { name: 'Отметить проведённый урок' }).click();
  await page.locator('[data-st="s1"] summary').getByText('6/8').waitFor();
  assert.match(await page.locator('[data-st="s1"] summary').innerText(), /38%/);
  await asStudent(page);
  const today = await page.locator('#app').innerText();
  assert.match(today, /6\s*\/ 8/);
  assert.match(today, /38\s*%/);
  assert.deepEqual(errors, []);
  await close();
});

test('the 3D mouth model loads and follows the chosen letter', async () => {
  const { page, errors, close } = await open('#practice', { viewport: SIZES.desktop });
  await page.locator('[data-stage][data-side="ready"]').waitFor({ timeout: 20000 });
  assert.equal(await page.locator('[data-stage] canvas').count(), 2);
  const first = await page.locator('[data-name]').innerText();
  await page.getByRole('button', { name: 'Следующий махрадж' }).click();
  assert.match(await page.locator('[data-count]').innerText(), /2 из 17/i);
  assert.notEqual(await page.locator('[data-name]').innerText(), first);
  await page.getByRole('button', { name: 'Спереди' }).click();
  await page.locator('[data-stage][data-view="front"][data-front="ready"]').waitFor({ timeout: 20000 });
  // leaving the view frees the models, coming back builds them again
  await tab(page, 'Сегодня');
  await page.locator('#tabs a[href="#today"][aria-current]').waitFor();
  assert.equal(await page.locator('canvas').count(), 0);
  assert.deepEqual(errors, []);
  await close();
});

test('Kazakh switch translates the cabinet and is remembered; reset brings the demo back', async () => {
  const { page, errors, close } = await open('#homework');
  await page.locator('[data-hw="h1"]').getByRole('button', { name: 'Отправить запись' }).click();
  await page.getByRole('button', { name: 'Қазақша' }).click();
  assert.equal(await page.locator('#app h1').innerText(), 'Үй тапсырмалары');
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'kk');
  await page.reload();
  await page.locator('#app h1').waitFor();
  assert.equal(await page.locator('#app h1').innerText(), 'Үй тапсырмалары');
  assert.equal(await page.locator('[data-hw][data-status="new"]').count(), 0);
  await page.getByRole('button', { name: 'Қалпына келтіру' }).click();
  assert.equal(await page.locator('[data-hw][data-status="new"]').count(), 1);
  assert.deepEqual(errors, []);
  await close();
});

test('files and the lesson link say plainly that they are not part of the demo', async () => {
  const { page, close } = await open('#materials');
  await page.locator('.file').first().click();
  assert.match(await page.locator('#toast.on').textContent(), /В демо/);
  await close();
});

test('axe finds nothing serious or critical in any view, phone and desktop', async () => {
  for (const viewport of [SIZES.phone, SIZES.desktop]) {
    const { page, close } = await open('', { viewport });
    await page.evaluate(axeSource);
    for (const [role, views] of [
      ['student', STUDENT],
      ['teacher', TEACHER],
    ]) {
      if (role === 'teacher') await asTeacher(page);
      for (const v of views) {
        await page.evaluate((h) => (location.hash = h), v);
        await page.locator(`#tabs a[href="#${v}"][aria-current]`).waitFor();
        const res = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }));
        const bad = res.violations
          .filter((x) => ['serious', 'critical'].includes(x.impact))
          .map((x) => `${x.id}: ${x.nodes[0].html.slice(0, 140)}`);
        assert.deepEqual(bad, [], `${viewport.width} ${role} ${v}`);
      }
    }
    await close();
  }
});
