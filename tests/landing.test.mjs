// End-to-end suite for the landing (landing/dist), from a visitor's point of view.
// Run: npm run landing:test   (builds the landing first; needs the Chrome installed on this machine).
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startServer } from './server.mjs';

const DIST = fileURLToPath(new URL('../landing/dist/', import.meta.url));
const PAGES = ['index.html', 'kk/index.html', 'privacy.html', 'kk/privacy.html'];
const LANDINGS = ['index.html', 'kk/index.html'];
const SIZES = {
  tiny: { width: 320, height: 700 },
  phone: { width: 390, height: 844 },
  tablet: { width: 768, height: 1024 },
  laptop: { width: 1024, height: 768 },
  desktop: { width: 1440, height: 900 },
};
const EXTERNAL = /^https?:\/\/(?!127\.0\.0\.1)/;
const WA = '77072202708';
const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

let server;
let browser;

before(async () => {
  assert.ok(existsSync(join(DIST, 'index.html')), 'landing/dist is missing: run node landing/build.mjs first');
  server = await startServer(DIST);
  browser = await chromium.launch({ channel: 'chrome', headless: true });
});
after(async () => {
  await browser?.close();
  server?.close();
});

/**
 * A fresh context with one page open. Collects script errors, console errors and failed requests in `errors`.
 * Outside hosts (fonts, WhatsApp) are answered with an empty body so the run does not depend on the network.
 */
const open = async (path = 'index.html', { viewport = SIZES.phone, motion = 'reduce', js = true, init } = {}) => {
  const ctx = await browser.newContext({ viewport, reducedMotion: motion, javaScriptEnabled: js, hasTouch: viewport.width < 768 });
  ctx.setDefaultTimeout(10000);
  await ctx.route(EXTERNAL, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('script: ' + e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));
  page.on('response', (r) => r.status() >= 400 && errors.push(`http ${r.status()}: ${r.url()}`));
  page.on('requestfailed', (r) => !EXTERNAL.test(r.url()) && errors.push('failed: ' + r.url()));
  await page.goto(server.url + path, { waitUntil: 'load' });
  return { page, errors, close: () => ctx.close() };
};

/** How far the page sticks out sideways, and the innermost elements that do it (a failure then names the culprit). */
const tooWide = (page) =>
  page.evaluate(() => {
    const px = document.documentElement.scrollWidth - innerWidth;
    if (px <= 0) return null;
    const out = [...document.querySelectorAll('body *')].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width && r.right > innerWidth + 0.5 && !e.closest('.aurora, .scroller, .hero-photo');
    });
    const inner = out.filter((e) => !out.some((o) => o !== e && e.contains(o)));
    return `${px}px: ${inner.map((e) => `<${e.localName} class="${e.getAttribute('class') ?? ''}"> ${e.textContent.trim().slice(0, 40)}`).join(' | ')}`;
  });

const html = (path) => readFileSync(join(DIST, path), 'utf8');
const attrs = (src, tag) => [...src.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, 'g'))].map((m) => m[1]);
const attr = (tagAttrs, name) => tagAttrs.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];

/* ───── the built files ───── */

test('every page is complete HTML before any script runs: language, title, description, canonical, alternates, preview', () => {
  for (const path of PAGES) {
    const src = html(path);
    const lang = path.startsWith('kk/') ? 'kk' : 'ru';
    assert.match(src, new RegExp(`<html lang="${lang}"`), path);
    assert.match(src, /<title>[^<]{10,}<\/title>/, path);
    assert.match(src, /<meta name="description" content="[^"]{30,}">/, path);
    const canonical = src.match(/<link rel="canonical" href="([^"]+)">/)?.[1];
    assert.ok(canonical?.startsWith('https://swadreef.com/'), path);
    for (const hl of ['ru', 'kk', 'x-default'])
      assert.match(src, new RegExp(`hreflang="${hl}" href="https://swadreef.com/`), `${path} ${hl}`);
    assert.match(src, /<meta property="og:image" content="https:\/\/swadreef\.com\/img\/og\.jpg">/, path);
    assert.match(src, /<h1[\s>]/, path);
  }
});

test('the landing describes the academy in structured data with real prices', () => {
  for (const path of LANDINGS) {
    const json = html(path).match(/<script type="application\/ld\+json">(.+?)<\/script>/)?.[1];
    const data = JSON.parse(json);
    assert.equal(data['@type'], 'EducationalOrganization');
    assert.equal(data.telephone, '+' + WA);
    assert.deepEqual(
      data.makesOffer.map((o) => o.price),
      [5000, 80000, 25000],
    );
  }
});

test('the house style holds: no long dashes, no placeholders left in the text', () => {
  for (const path of PAGES) {
    const src = html(path);
    assert.ok(!src.includes('\u2014'), `${path} has a long dash`);
    assert.ok(!/undefined|\[object Object\]|NaN/.test(src.replace(/<script[\s\S]*?<\/script>/g, '')), `${path} has a placeholder`);
  }
});

test('every local link and image points at a file that exists; images keep their size and an alt', () => {
  for (const path of PAGES) {
    const src = html(path);
    const here = dirname(join(DIST, path));
    for (const a of attrs(src, 'a')) {
      const href = attr(a, 'href');
      if (!href || href.startsWith('#') || /^https?:/.test(href)) continue;
      const file = join(here, href.split('#')[0] || 'index.html');
      assert.ok(existsSync(file), `${path}: link ${href}`);
    }
    for (const img of attrs(src, 'img')) {
      const file = join(here, attr(img, 'src'));
      assert.ok(existsSync(file), `${path}: image ${attr(img, 'src')}`);
      assert.ok(attr(img, 'width') && attr(img, 'height'), `${path}: ${attr(img, 'src')} has no size`);
      assert.ok(attr(img, 'alt') !== undefined, `${path}: ${attr(img, 'src')} has no alt`);
    }
    for (const a of attrs(src, 'a').filter((x) => attr(x, 'target') === '_blank')) assert.equal(attr(a, 'rel'), 'noopener', path);
  }
});

/* ───── in the browser ───── */

test('the pages load clean and never scroll sideways, from a small phone to a wide screen', async () => {
  for (const path of PAGES) {
    for (const [name, viewport] of Object.entries(SIZES)) {
      const { page, errors, close } = await open(path, { viewport });
      await page.evaluate(() => document.fonts.ready);
      assert.equal(await tooWide(page), null, `${path} at ${name} is too wide`);
      assert.deepEqual(errors, [], `${path} at ${name}`);
      await close();
    }
  }
});

test('a wider system font, shown until the web font loads, does not push the page sideways', async () => {
  for (const path of LANDINGS) {
    const { page, close } = await open(path, { viewport: SIZES.tiny });
    await page.addStyleTag({ content: ':root{--font:Verdana,"DejaVu Sans",sans-serif!important} *{letter-spacing:0.08em!important}' });
    assert.equal(await tooWide(page), null, `${path} is too wide`);
    await close();
  }
});

test('without JavaScript the whole page is still there and the request button still opens WhatsApp', async () => {
  const { page, close } = await open('index.html', { js: false });
  for (const id of ['programs', 'how', 'price', 'reviews', 'faq', 'signup']) assert.ok(await page.locator('#' + id).isVisible(), id);
  assert.equal(await page.locator('#programs article').count(), 4);
  assert.ok((await page.locator('#reviews figure').count()) >= 4);
  assert.match(await page.locator('#send').getAttribute('href'), new RegExp(`^https://wa\\.me/${WA}\\?text=`));
  await close();
});

test('the language switch leads to the same page in the other language', async () => {
  const { page, close } = await open('index.html');
  await page.locator('.bar .lang a[hreflang="kk"]').click();
  await page.waitForURL(/\/kk\/index\.html$/);
  assert.equal(await page.locator('html').getAttribute('lang'), 'kk');
  assert.equal(await page.locator('.bar .lang a[aria-current]').getAttribute('hreflang'), 'kk');
  await page.locator('.bar .lang a[hreflang="ru"]').click();
  await page.waitForURL((u) => u.pathname === '/index.html');
  assert.equal(await page.locator('html').getAttribute('lang'), 'ru');
  await close();
});

test('on a phone the menu opens, and a section link closes it and jumps there', async () => {
  const { page, close } = await open('index.html');
  await page.getByRole('button', { name: 'Меню', exact: true }).click();
  const menu = page.locator('#menu');
  await assert.doesNotReject(menu.waitFor({ state: 'visible' }));
  await menu.getByRole('link', { name: 'Стоимость' }).click();
  await menu.waitFor({ state: 'hidden' });
  await page.waitForFunction(() => Math.abs(document.getElementById('price').getBoundingClientRect().top) < 140);
  assert.equal(new URL(page.url()).hash, '#price');
  await close();
});

test('the first price card is the trial lesson: 5 000 with the regular 10 000 crossed out', async () => {
  for (const [path, title] of [
    ['index.html', 'Пробный урок'],
    ['kk/index.html', 'Сынақ сабағы'],
  ]) {
    const { page, close } = await open(path);
    const card = page.locator('#price article').first();
    assert.equal(await card.locator('h3').textContent(), title);
    const amount = card.locator('.amount');
    assert.match((await amount.textContent()).replace(/\s/g, ' '), /5 000 ₸.*10 000 ₸/);
    assert.equal(await amount.locator('s').evaluate((el) => getComputedStyle(el).textDecorationLine), 'line-through');
    assert.equal(await page.locator('#gift').count(), 0, 'the gift certificate is not on the landing');
    await close();
  }
});

test('scrolling the whole page: the top bar stays put, every block ends up fully shown, nothing slides sideways', async () => {
  for (const viewport of [SIZES.phone, SIZES.desktop]) {
    const { page, errors, close } = await open('index.html', { viewport, motion: 'no-preference' });
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < height; y += Math.round(viewport.height * 0.6)) {
      await page.mouse.wheel(0, Math.round(viewport.height * 0.6));
      await page.waitForTimeout(60);
      const state = await page.evaluate(() => ({
        x: scrollX,
        barTop: Math.round(document.querySelector('.bar-in').getBoundingClientRect().top),
        // blocks whose top is in the upper half of the screen must have finished appearing
        dim: [...document.querySelectorAll('[data-reveal]')].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.top > 0 && r.top < innerHeight * 0.4 && Number(getComputedStyle(el).opacity) < 0.99;
        }).length,
      }));
      assert.equal(state.x, 0);
      assert.equal(state.barTop, 12);
      assert.equal(state.dim, 0, `a block is still faded at ${viewport.width}px`);
    }
    assert.ok(await page.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 2), 'reached the footer');
    assert.ok(await page.locator('footer').isVisible());
    assert.deepEqual(errors, []);
    await close();
  }
});

test('the menu also works in a browser without popovers, and closes on Escape or a press outside', async () => {
  const { page, close } = await open('index.html', {
    init: () => {
      delete HTMLElement.prototype.showPopover;
      delete HTMLElement.prototype.hidePopover;
      delete HTMLElement.prototype.togglePopover;
    },
  });
  const menu = page.locator('#menu');
  const isOpen = () => menu.evaluate((el) => el.classList.contains('open'));
  await page.evaluate(() => document.querySelector('.menu-btn').click());
  assert.equal(await isOpen(), true);
  await page.keyboard.press('Escape');
  assert.equal(await isOpen(), false);
  await page.evaluate(() => document.querySelector('.menu-btn').click());
  await page.evaluate(() => document.querySelector('#menu a[href="#faq"]').click());
  assert.equal(await isOpen(), false);
  assert.equal(new URL(page.url()).hash, '#faq');
  await close();
});

test('the review arrows move the row on a computer', async () => {
  const { page, close } = await open('index.html', { viewport: SIZES.desktop });
  const strip = page.locator('#reviews-list');
  const prev = page.getByRole('button', { name: 'Предыдущий отзыв' });
  assert.ok(await prev.isDisabled());
  await page.getByRole('button', { name: 'Следующий отзыв' }).click();
  await page.waitForFunction(() => document.getElementById('reviews-list').scrollLeft > 100);
  await page.waitForFunction(() => !document.querySelector('[data-scroll="-1"]').disabled);
  assert.ok((await strip.evaluate((el) => el.scrollLeft)) > 100);
  await close();
});

/* ───── the request form ───── */

const recap = (page) =>
  page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-r]')].map((el) => [el.dataset.r, el.textContent])));
const message = async (page) => decodeURIComponent((await page.locator('#send').getAttribute('href')).split('?text=')[1]);

test('a price card fills the form in: the 8-lesson package means individual lessons', async () => {
  const { page, close } = await open('index.html', { viewport: SIZES.desktop });
  await page.locator('.price.lift a.btn').click();
  const r = await recap(page);
  assert.equal(r.format, 'Индивидуально');
  assert.equal(r.price.replace(/\s/g, ' '), 'Пробный урок 5 000 ₸, дальше 10 000 ₸ за урок или 80 000 ₸ за 8 уроков в месяц');
  assert.equal(new URL(page.url()).hash, '#signup');
  await close();
});

test('time slots: one per day, two a week, the oldest gives way, and choosing a time means individual lessons', async () => {
  const { page, close } = await open('index.html', { viewport: SIZES.desktop });
  const slot = (v) => page.locator(`input[name="slot"][value="${v}"]`);
  const checked = () => page.$$eval('input[name="slot"]:checked', (els) => els.map((e) => e.value));

  const form = page.locator('#enroll');
  await form.getByRole('radio', { name: 'В группе', exact: true }).check();
  assert.ok(await page.locator('[data-slots]').isHidden(), 'group lessons have their own schedule');
  assert.ok(await page.locator('[data-group]').isVisible());

  await form.getByRole('radio', { name: 'Пока не знаю', exact: true }).check();
  await slot('1|11:00').check({ force: true });
  assert.equal((await recap(page)).format, 'Индивидуально');

  await slot('1|12:00').check({ force: true });
  assert.deepEqual(await checked(), ['1|12:00'], 'a second time on Monday replaces the first');
  assert.match(await page.locator('#copy-status').textContent(), /В один день - одно время, поэтому Пн 11:00 убрали/);

  await slot('2|09:00').check({ force: true });
  await slot('0|16:00').check({ force: true });
  assert.deepEqual((await checked()).sort(), ['0|16:00', '2|09:00'], 'a third time drops the oldest');
  assert.match(await page.locator('#copy-status').textContent(), /Можно выбрать два времени, поэтому Пн 12:00 убрали/);
  assert.equal((await recap(page)).time, 'Вт 09:00, Вс 16:00');
  await close();
});

test('the WhatsApp message carries every answer, and only the answers given', async () => {
  const { page, close } = await open('index.html', { viewport: SIZES.desktop });
  const bare = await message(page);
  assert.ok(!bare.includes('Имя:') && !bare.includes('Контакт:'), 'empty fields stay out of the message');

  const form = page.locator('#enroll');
  await form.getByRole('radio', { name: 'Таджвид с нуля', exact: true }).check();
  await page.locator('input[name="slot"][value="4|13:00"]').check({ force: true });
  await form.getByRole('radio', { name: 'Казахский', exact: true }).check();
  await page.locator('#name').fill('Ada Lovelace');
  await page.locator('#contact').fill('+7 700 000 00 00');
  await page.locator('#other').fill('после 18:00');
  assert.equal(
    await message(page),
    [
      'Ассаляму алейкум! Хочу записаться в Swadreef Academy.',
      'Имя: Ada Lovelace',
      'Программа: Таджвид с нуля',
      'Формат: Индивидуально',
      'Язык занятий: Казахский',
      'Контакт: +7 700 000 00 00',
      'Удобное время: Чт 13:00, после 18:00',
    ].join('\n'),
  );
  assert.equal(await page.locator('#send').getAttribute('target'), '_blank');
  await close();
});

test('the Kazakh form writes a Kazakh message with Kazakh as the default language', async () => {
  const { page, close } = await open('kk/index.html', { viewport: SIZES.desktop });
  const text = await message(page);
  assert.match(text, /^Ассаламу алейкум! Swadreef Academy-ге жазылғым келеді\./);
  assert.match(text, /Сабақ тілі: Қазақша/);
  await close();
});

test('copying the request: it is copied when the clipboard works, and shown to copy by hand when it does not', async () => {
  const copied = await open('index.html', {
    viewport: SIZES.desktop,
    init: () => {
      window.__copied = null;
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => (window.__copied = t) } });
    },
  });
  await copied.page.locator('#name').fill('Paul Smith');
  await copied.page.locator('#copy').click();
  await copied.page.waitForFunction(() => window.__copied !== null);
  assert.match(await copied.page.evaluate(() => window.__copied), /Имя: Paul Smith/);
  assert.ok((await copied.page.locator('#copy-status').textContent()).length > 3);
  assert.ok(await copied.page.locator('#copy-text').isHidden());
  await copied.close();

  const blocked = await open('index.html', {
    viewport: SIZES.desktop,
    init: () => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => Promise.reject(new Error('denied')) } }),
  });
  await blocked.page.locator('#copy').click();
  await blocked.page.locator('#copy-text').waitFor({ state: 'visible' });
  assert.match(await blocked.page.locator('#copy-text').inputValue(), /^Ассаляму алейкум!/);
  await blocked.close();
});

/* ───── accessibility ───── */

test('axe finds nothing serious or critical on any page, phone and desktop', async () => {
  const found = [];
  for (const path of PAGES) {
    for (const viewport of [SIZES.phone, SIZES.desktop]) {
      const { page, close } = await open(path, { viewport });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(axeSource);
      const { violations } = await page.evaluate(() =>
        window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }),
      );
      for (const v of violations.filter((x) => x.impact === 'serious' || x.impact === 'critical'))
        found.push(
          `${path} ${viewport.width}px [${v.impact}] ${v.id}: ${v.nodes
            .map((n) => n.target.join(' '))
            .slice(0, 3)
            .join(', ')}`,
        );
      await close();
    }
  }
  assert.deepEqual(found, []);
});
