// End-to-end suite for the Swadreef Academy site, written from a visitor's point of view.
// Run: node --test tests/e2e.test.mjs   (needs the Chrome installed on this machine; one browser, one context per test).
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { chromium } from 'playwright-core';
import { startServer } from './server.mjs';

// The content modules look at localStorage when they are imported; Node has none (and warns when asked).
Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true });
const { setLang } = await import('../site/js/i18n.js');
const { ROUTES } = await import('../site/js/routes.js');
const quizContent = await import('../site/js/content/quiz.js');
const lessonContent = await import('../site/js/content/lessons.js');
const programContent = await import('../site/js/content/programs.js');

const PHONE = { width: 390, height: 844 };
const TINY = { width: 320, height: 700 };
const DESKTOP = { width: 1280, height: 900 };
const EXTERNAL = /^https?:\/\/(?!127\.0\.0\.1)/;
const SUFFIX = ' | Swadreef Academy';
const WA = '77072202708';

let server;
let browser;

before(async () => {
  server = await startServer();
  browser = await chromium.launch({ channel: 'chrome', headless: true });
});
after(async () => {
  await browser?.close();
  server?.close();
});

/** Content of the site in a language, read straight from its own content modules. */
const inLang = (lang, fn) => {
  setLang(lang);
  try {
    return fn();
  } finally {
    setLang('ru');
  }
};

/**
 * A fresh browser context with one page on the given route.
 * Collects every script error, console error, failed request and HTTP error in `errors`.
 * Outside hosts (fonts) are answered with an empty body so the run does not depend on the network.
 */
const open = async ({ route = 'home', viewport = PHONE, lang = 'ru', motion = 'reduce', clock = false, init, context = {} } = {}) => {
  const ctx = await browser.newContext({ viewport, reducedMotion: motion, ...context });
  ctx.setDefaultTimeout(10000);
  await ctx.route(EXTERNAL, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await ctx.addInitScript((l) => {
    try {
      if (localStorage.getItem('sw-lang') === null) localStorage.setItem('sw-lang', l);
    } catch {
      /* storage may be blocked on purpose by a test */
    }
  }, lang);
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
  page.on('requestfailed', (r) => r.failure()?.errorText !== 'net::ERR_ABORTED' && errors.push(`failed: ${r.url()}`));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));
  if (clock) await page.clock.install();
  if (route !== null) {
    await page.goto(`${server.url}${route ? '#' + route : ''}`);
    await page.waitForSelector('#main h1');
  }
  return { page, ctx, errors, close: () => ctx.close() };
};

/** Runs a scenario in its own context and fails it when the site logged any error on the way. */
const scenario = (name, options, fn, testOptions = {}) =>
  test(name, { timeout: 90000, ...testOptions }, async () => {
    const s = await open(options);
    try {
      await fn(s);
      assert.deepEqual(s.errors, [], 'the site must not log errors or fail requests');
    } finally {
      await s.close();
    }
  });

/** Runs `action` and waits until the page content was rebuilt (a new page or a language switch). */
const swap = async (page, action) => {
  await page.evaluate(() => {
    window.qaMark = document.querySelector('#main').firstElementChild;
  });
  await action();
  await page.waitForFunction(() => {
    const first = document.querySelector('#main').firstElementChild;
    return first && first !== window.qaMark;
  });
};

/** Moves to another route through the address, as a typed link would. */
const go = (page, id) => swap(page, () => page.evaluate((h) => (location.hash = h), `#${id}`));

const hash = (page) => page.evaluate(() => location.hash);
const h1 = (page) => page.locator('#main h1').first().innerText();
const title = (page) => page.title();
const lang = (page) => page.evaluate(() => document.documentElement.lang);
const stored = (page, key, area = 'localStorage') => page.evaluate(([k, a]) => window[a].getItem(k), [key, area]);
const activeIn = (page, selector) => page.evaluate((s) => Boolean(document.activeElement?.closest(s)), selector);

/**
 * Clicks like a finger or mouse: at the place of the element on screen, without scrolling first. The top bar is sticky, and
 * locator.click() would scroll the page to the bar's place in the document before pressing it, which a visitor never does.
 */
const tap = async (locator) => {
  const box = await locator.boundingBox();
  assert.ok(box, 'the element to press is on screen');
  await locator.page().mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};

/** Language switch through the top bar. */
const switchLang = (page, code) => swap(page, () => tap(page.locator(`#top [data-lang="${code}"]`)));

/** Headings of the main pages in Russian, written down independently of the site's own content files. */
const RU_H1 = {
  about: 'О Swadreef Academy',
  programs: 'Программы обучения',
  price: 'Стоимость обучения',
  method: 'Методика обучения',
  topics: 'Примеры уроков',
  test: 'Проверьте свой уровень',
  qamar: 'MyQamar',
  cabinet: 'Личный кабинет',
  reviews: 'Отзывы учениц',
  faq: 'Частые вопросы',
  contact: 'Подобрать обучение',
  privacy: 'Политика конфиденциальности',
  tajweed: 'Таджвид с нуля',
  tasheeh: 'Тасхих',
  makhraj: 'Махраджи',
  nun: 'Нун с сукуном',
};
const LESSONS = ['makhraj', 'nun', 'madd', 'qalqala', 'mim', 'allah', 'waqf', 'sifat', 'joining', 'mistakes'];
const ALL_ROUTES = Object.keys(ROUTES);

/* ───── 1. Navigation ───── */

const openMenu = async (page) => {
  await tap(page.locator('#top .menu-btn'));
  await page.waitForFunction(() => document.querySelector('#menu').open);
};

scenario(
  'navigation: every link of the wide top bar opens its page, marks itself current and moves focus to the content',
  { viewport: DESKTOP },
  async ({ page }) => {
    const hrefs = await page.locator('#top .top-nav a').evaluateAll((a) => a.map((x) => x.getAttribute('href')));
    assert.deepEqual(hrefs, ['#programs', '#topics', '#test', '#price', '#about']);
    for (const href of hrefs) {
      const id = href.slice(1);
      await swap(page, () => tap(page.locator(`#top .top-nav a[href="${href}"]`)));
      assert.equal(await hash(page), href);
      assert.equal(await h1(page), RU_H1[id]);
      assert.equal(await title(page), RU_H1[id] + SUFFIX);
      assert.equal(
        await page.locator('#top .top-nav a[aria-current="page"]').getAttribute('href'),
        href,
        'the open page is marked current',
      );
      assert.equal(await page.evaluate(() => document.activeElement.id), 'main', 'focus moves to the content');
    }
    await swap(page, () => tap(page.locator('#top .brand')));
    assert.equal(await hash(page), '#home');
    assert.equal(await h1(page), 'Научитесь читать Коран правильно и осознанно');
    assert.match(await title(page), /^Swadreef Academy/);
    assert.doesNotMatch(await title(page), /\| Swadreef Academy$/, 'the home page has its own title');
    await swap(page, () => tap(page.locator('#top .top-side a[href="#contact"]')));
    assert.equal(await h1(page), RU_H1.contact);
    assert.equal(await page.locator('#top .top-nav a[aria-current="page"]').count(), 0);
  },
);

scenario('navigation: the wide top bar is replaced by the menu button on a phone', { viewport: PHONE }, async ({ page }) => {
  assert.equal(await page.locator('#top .top-nav').isVisible(), false);
  assert.equal(await page.locator('#top .menu-btn').isVisible(), true);
});

const MENU_IDS = ['programs', 'price', 'method', 'topics', 'test', 'about', 'founder', 'reviews', 'faq', 'cabinet', 'qamar'];

scenario('navigation: every link of the full-screen menu leads to its page and closes the menu', { viewport: PHONE }, async ({ page }) => {
  await openMenu(page);
  const hrefs = await page.locator('#menu .menu-body a').evaluateAll((a) => a.map((x) => x.getAttribute('href').slice(1)));
  assert.deepEqual([...hrefs].sort(), [...MENU_IDS].sort());
  assert.equal(await page.locator('#menu .menu-group').count(), 3);
  assert.equal(await page.locator('#menu .menu-foot a[href="#contact"]').count(), 1, 'the menu also offers the sign-up');
  assert.equal(await page.locator('#menu .menu-foot a[href^="https://wa.me/"]').getAttribute('href'), `https://wa.me/${WA}`);
  assert.match(
    await page.locator('#menu .menu-foot a[href^="https://www.instagram.com/"]').getAttribute('href'),
    /instagram\.com\/swadreef\.academy/,
  );
  await page.keyboard.press('Escape');
  for (const id of MENU_IDS) {
    await openMenu(page);
    await swap(page, () => page.locator(`#menu .menu-body a[href="#${id}"]`).click());
    assert.equal(await page.evaluate(() => document.querySelector('#menu').open), false, `${id}: the menu closes`);
    assert.equal(await hash(page), `#${id}`);
    if (RU_H1[id]) assert.equal(await h1(page), RU_H1[id]);
    assert.equal(await title(page), (await h1(page)) + SUFFIX, `${id}: the title follows the heading`);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'main', `${id}: focus moves to the content`);
  }
});

scenario(
  'navigation: the menu opens as a modal dialog, traps focus, and Esc or the close button closes it',
  { viewport: PHONE },
  async ({ page }) => {
    await openMenu(page);
    assert.equal(await page.evaluate(() => document.querySelector('#menu').matches(':modal')), true);
    assert.ok(await activeIn(page, '#menu'), 'focus goes into the menu');
    // Focus may leave the page for the browser's own controls (the document body), but never reaches the page behind the menu.
    const trapped = () => page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement.closest('#menu')));
    let leftThePage = false;
    for (const key of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press(key);
        assert.ok(await trapped(), `${key} ${i + 1} stays inside the menu`);
        leftThePage ||= await page.evaluate(() => document.activeElement === document.body);
      }
    }
    assert.ok(leftThePage, 'the focus cycle goes through the browser controls and comes back into the menu');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.querySelector('#menu').open), false);
    assert.ok(await activeIn(page, '#top .menu-btn'), 'focus returns to the menu button');
    assert.equal(await hash(page), '#home', 'Esc does not navigate');
    await openMenu(page);
    await page.locator('#menu [data-menu="close"]').click();
    assert.equal(await page.evaluate(() => document.querySelector('#menu').open), false);
    assert.ok(await activeIn(page, '#top .menu-btn'), 'focus returns to the menu button after the close button too');
  },
);

scenario(
  'navigation: choosing the page that is already open closes the menu and scrolls to the top',
  { viewport: PHONE, route: 'about' },
  async ({ page }) => {
    await page.evaluate(() => scrollTo(0, 900));
    await page.waitForFunction(() => scrollY > 800);
    await openMenu(page);
    await page.locator('#menu .menu-body a[href="#about"]').click();
    await page.waitForFunction(() => scrollY === 0);
    assert.equal(await page.evaluate(() => document.querySelector('#menu').open), false);
    assert.equal(await hash(page), '#about');
  },
);

scenario(
  'navigation: Back and Forward bring the previous pages back, with their scroll position',
  { viewport: PHONE },
  async ({ page }) => {
    await page.evaluate(() => scrollTo(0, 700));
    await page.waitForFunction(() => scrollY > 650);
    await openMenu(page);
    await swap(page, () => page.locator('#menu a[href="#about"]').click());
    await page.waitForFunction(() => scrollY === 0);
    await openMenu(page);
    await swap(page, () => page.locator('#menu a[href="#price"]').click());
    assert.equal(await h1(page), RU_H1.price);
    await swap(page, () => page.goBack());
    assert.equal(await hash(page), '#about');
    assert.equal(await h1(page), RU_H1.about);
    assert.equal(await title(page), RU_H1.about + SUFFIX);
    await swap(page, () => page.goBack());
    assert.equal(await hash(page), '#home');
    assert.equal(await h1(page), 'Научитесь читать Коран правильно и осознанно');
    await page.waitForFunction(() => Math.abs(scrollY - 700) < 40);
    await swap(page, () => page.goForward());
    assert.equal(await h1(page), RU_H1.about);
    await swap(page, () => page.goForward());
    assert.equal(await h1(page), RU_H1.price);
  },
);

scenario('navigation: an unknown address falls back to the home page and does not trap Back', { route: null }, async ({ page }) => {
  await page.goto(server.url + '#about');
  await page.waitForSelector('#main h1');
  await swap(page, () => page.evaluate(() => (location.hash = '#no-such-page')));
  assert.equal(await h1(page), 'Научитесь читать Коран правильно и осознанно');
  assert.equal(await hash(page), '#home', 'the address is corrected');
  await swap(page, () => page.goBack());
  assert.equal(await h1(page), RU_H1.about, 'Back leads to the previous real page, not to the unknown address');
  for (const [typed, shown] of [
    ['#PRICE', 'price'],
    ['#/faq', 'faq'],
    ['#faq?x=1', 'faq'],
    ['#%E0%A4%A', 'home'],
  ]) {
    await swap(page, () => page.evaluate((h) => (location.hash = h), typed));
    assert.equal(await hash(page), `#${shown}`, `${typed} leads to ${shown}`);
  }
});

scenario('navigation: an unknown address on first load shows the home page', { route: null }, async ({ page }) => {
  await page.goto(server.url + '#zzz');
  await page.waitForSelector('#main h1');
  assert.equal(await h1(page), 'Научитесь читать Коран правильно и осознанно');
  assert.equal(await hash(page), '#home');
  await page.goto(server.url);
  await page.waitForSelector('#main h1');
  assert.equal(await h1(page), 'Научитесь читать Коран правильно и осознанно');
});

scenario('navigation: the skip link moves focus to the content', { route: 'faq' }, async ({ page }) => {
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.hasAttribute('data-skip')), true, 'the skip link is the first stop');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main');
  assert.equal(await hash(page), '#faq', 'the address is not changed');
});

scenario('navigation: every route has a distinct title that follows its heading', { viewport: PHONE }, async ({ page }) => {
  const seen = new Map();
  for (const id of ALL_ROUTES.filter((r) => r !== 'home')) {
    await go(page, id);
    const t = await title(page);
    assert.equal(t, (await h1(page)) + SUFFIX, `${id}: title = heading + suffix`);
    assert.equal(seen.has(t), false, `${id}: title is distinct (same as ${seen.get(t)})`);
    seen.set(t, id);
    assert.equal(await page.locator('#main h1').count(), 1, `${id}: exactly one h1`);
    assert.ok((await page.locator('meta[name="description"]').getAttribute('content')).length > 20, `${id}: description is filled`);
  }
});

/* ───── 2. Language ───── */

scenario(
  'language: RU/KZ switch translates the page, keeps the page and place, and survives a reload',
  { route: 'price' },
  async ({ page }) => {
    const ruH1 = await h1(page);
    assert.equal(await lang(page), 'ru');
    assert.equal(await page.locator('#top [data-lang="ru"]').getAttribute('aria-pressed'), 'true');
    await page.evaluate(() => scrollTo(0, 600));
    await page.waitForFunction(() => scrollY > 550);
    await switchLang(page, 'kk');
    assert.equal(await lang(page), 'kk');
    assert.equal(await hash(page), '#price');
    assert.notEqual(await h1(page), ruH1);
    assert.equal(await h1(page), 'Оқу құны');
    assert.equal(await title(page), 'Оқу құны' + SUFFIX);
    assert.equal(await page.locator('#top [data-lang="kk"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#top [data-lang="ru"]').getAttribute('aria-pressed'), 'false');
    assert.equal(await stored(page, 'sw-lang'), 'kk');
    assert.ok(Math.abs((await page.evaluate(() => scrollY)) - 600) < 10, 'the reading position is kept');
    assert.ok(await activeIn(page, '#top [data-lang="kk"]'), 'focus stays on the language button');
    assert.equal(await page.locator('#top .top-side a[href="#contact"]').innerText(), 'Жазылу');
    assert.equal(await page.locator('[data-skip]').innerText(), 'Мазмұнға өту');
    await page.reload();
    await page.waitForSelector('#main h1');
    assert.equal(await lang(page), 'kk');
    assert.equal(await hash(page), '#price');
    assert.equal(await h1(page), 'Оқу құны');
    await switchLang(page, 'ru');
    assert.equal(await lang(page), 'ru');
    assert.equal(await h1(page), ruH1);
    assert.equal(await stored(page, 'sw-lang'), 'ru');
  },
);

scenario('language: every route is translated, no Russian headings are left in Kazakh', { lang: 'kk' }, async ({ page }) => {
  for (const id of ALL_ROUTES.filter((r) => r !== 'home')) {
    await go(page, id);
    const heading = await h1(page);
    if (!['founder', 'qamar', 'tasheeh'].includes(id)) assert.notEqual(heading, RU_H1[id] ?? '', `${id}: heading differs from Russian`);
    assert.match(await title(page), /Swadreef Academy$/);
    assert.equal(await lang(page), 'kk');
  }
});

scenario(
  'language: switching inside the open menu keeps the menu open and the focus on the button',
  { viewport: PHONE, route: 'faq' },
  async ({ page }) => {
    await openMenu(page);
    const before = await page.locator('#menu .menu-group h2').first().innerText();
    await swap(page, () => page.locator('#menu [data-lang="kk"]').click());
    await page.waitForFunction(() => document.querySelector('#menu').open);
    assert.equal(await lang(page), 'kk');
    assert.notEqual(await page.locator('#menu .menu-group h2').first().innerText(), before);
    assert.ok(await activeIn(page, '#menu [data-lang="kk"]'), 'focus stays on the KZ button inside the menu');
    assert.equal(await hash(page), '#faq');
    await page.keyboard.press('Escape');
    assert.equal(await h1(page), 'Жиі қойылатын сұрақтар');
  },
);

scenario('language: a junk saved value falls back to Russian', { route: null }, async ({ page }) => {
  await page.goto(server.url + '#about');
  await page.evaluate(() => localStorage.setItem('sw-lang', 'de'));
  await page.reload();
  await page.waitForSelector('#main h1');
  assert.equal(await lang(page), 'ru');
  assert.equal(await h1(page), RU_H1.about);
});

/* ───── 3. Home ───── */

const stageCount = (page) => page.locator('[data-stage-count]').textContent(); // the page shows it in capitals
const stageNumber = async (page) => Number((await stageCount(page)).match(/\d+/)[0]);
const untilStage = (page, n) =>
  page.waitForFunction((k) => /\d+/.exec(document.querySelector('[data-stage-count]').textContent)?.[0] === String(k), n);

scenario(
  'home: the hero offers the two ways in and the letter stage steps through the 17 points both ways',
  { route: 'home' },
  async ({ page }) => {
    assert.equal(await page.locator('.hero .actions a[href="#contact"]').count(), 1);
    assert.equal(await page.locator('.hero .actions a[href="#test"]').count(), 1);
    assert.equal(await stageCount(page), 'Махрадж 5 из 17');
    const first = {
      name: await page.locator('[data-stage-name]').textContent(),
      letters: await page.locator('[data-stage-letters]').textContent(),
    };
    assert.ok(first.name && first.letters);
    await page.locator('[data-stage-go="1"]').click();
    await untilStage(page, 6);
    assert.notEqual(await page.locator('[data-stage-name]').textContent(), first.name, 'the point name changes');
    assert.notEqual(await page.locator('[data-stage-letters]').textContent(), first.letters, 'the letters change');
    await page.locator('[data-stage-go="-1"]').click();
    await untilStage(page, 5);
    assert.equal(await page.locator('[data-stage-name]').textContent(), first.name, 'back to the same point');
    for (let n = 4; n >= 1; n--) {
      await page.locator('[data-stage-go="-1"]').click();
      await untilStage(page, n);
    }
    await page.locator('[data-stage-go="-1"]').click();
    await untilStage(page, 17);
    await page.locator('[data-stage-go="1"]').click();
    await untilStage(page, 1);
    const bar = await page.locator('[data-stage-bar]').evaluate((i) => i.style.width);
    assert.ok(Math.abs(parseFloat(bar) - 100 / 17) < 0.01, `the progress bar follows the point (${bar})`);
    assert.equal(await page.locator('[data-stage-go="1"]').getAttribute('aria-label'), 'Следующий махрадж');
  },
);

scenario(
  'home: the letter stage moves by itself, and stops for good under prefers-reduced-motion',
  { motion: 'no-preference', clock: true },
  async ({ page }) => {
    assert.equal(await stageNumber(page), 5);
    await page.clock.runFor(5000);
    await untilStage(page, 6);
    await page.clock.runFor(4500);
    await untilStage(page, 7);
  },
);

scenario(
  'home: with reduced motion the letter stage never advances without a click',
  { motion: 'reduce', clock: true },
  async ({ page }) => {
    await page.clock.runFor(60000);
    assert.equal(await stageNumber(page), 5);
    assert.equal(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), true);
    await page.locator('[data-stage-go="1"]').click();
    await page.clock.runFor(1000);
    await untilStage(page, 6);
    await page.clock.runFor(60000);
    assert.equal(await stageNumber(page), 6);
  },
);

scenario(
  'home: after the visitor takes the letter stage over with the mouse it stays where they left it',
  { motion: 'no-preference', clock: true },
  async ({ page }) => {
    await page.locator('[data-stage-go="1"]').click();
    await page.clock.runFor(500);
    await untilStage(page, 6);
    await page.clock.runFor(30000);
    assert.equal(await stageNumber(page), 6, 'no automatic steps while the pointer rests on the stage');
    await page.mouse.move(5, 5); // the pointer leaves the stage
    await page.clock.runFor(30000);
    assert.equal(await stageNumber(page), 6, 'no automatic steps after a manual one');
  },
);

scenario(
  'home: tapping next on a touch screen stops the automatic stepping (the finger lifting must not restart it)',
  { motion: 'no-preference', clock: true, context: { hasTouch: true } },
  async ({ page }) => {
    await page.locator('[data-stage-go="1"]').scrollIntoViewIfNeeded();
    const box = await page.locator('[data-stage-go="1"]').boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await page.clock.runFor(500);
    await untilStage(page, 6);
    await page.clock.runFor(30000);
    assert.equal(await stageNumber(page), 6, 'no automatic steps after a manual one');
  },
);

scenario('home: tapping a word of the ayah shows the teacher remark for that word only', { route: 'home' }, async ({ page }) => {
  const words = page.locator('[data-word]');
  const n = await words.count();
  assert.ok(n >= 3);
  assert.equal(await page.locator('[data-word][aria-pressed="true"]').count(), 1);
  assert.equal(await words.first().getAttribute('aria-pressed'), 'true', 'the first word is chosen on load');
  const tips = [];
  for (let i = 0; i < n; i++) {
    await words.nth(i).click();
    assert.equal(await page.locator('[data-word][aria-pressed="true"]').count(), 1);
    assert.equal(await words.nth(i).getAttribute('aria-pressed'), 'true');
    tips.push(await page.locator('[data-tip]').innerText());
  }
  assert.equal(new Set(tips).size, n, 'every word has its own remark');
  assert.ok(tips.every((t) => t.length > 10));
});

scenario('home: the flashcard turns over to the letter name and the next letter button moves on', { route: 'home' }, async ({ page }) => {
  const card = page.locator('[data-flash]');
  assert.equal(await card.getAttribute('aria-pressed'), 'false');
  const front = await card.locator('.big').innerText();
  assert.equal(await card.locator('.name').count(), 0);
  await card.click();
  await page.waitForFunction(() => document.querySelector('[data-flash]').getAttribute('aria-pressed') === 'true');
  assert.ok((await card.locator('.name').innerText()).length > 0, 'the back shows the letter name');
  assert.equal(await card.locator('.big').count(), 0);
  await card.click();
  await page.waitForFunction(() => document.querySelector('[data-flash]').getAttribute('aria-pressed') === 'false');
  assert.equal(await card.locator('.big').innerText(), front, 'turning back shows the same letter');
  const seen = new Set([front]);
  for (let i = 0; i < 3; i++) {
    const was = await card.locator('.big').innerText();
    await page.locator('[data-next-card]').click();
    await page.waitForFunction((w) => document.querySelector('[data-flash] .big')?.textContent !== w, was);
    seen.add(await card.locator('.big').innerText());
  }
  assert.equal(seen.size, 4, 'each press shows a new letter');
});

scenario('home: the flashcards come back to the first letter after the last', { route: 'home' }, async ({ page }) => {
  const total = await page.evaluate(async () => (await import('/js/content/practice.js')).flashcards().cards.length);
  const front = await page.locator('[data-flash] .big').innerText();
  for (let i = 0; i < total; i++) {
    const was = await page.locator('[data-flash] .big').innerText();
    await page.locator('[data-next-card]').click();
    await page.waitForFunction((w) => document.querySelector('[data-flash] .big')?.textContent !== w, was);
  }
  assert.equal(await page.locator('[data-flash] .big').innerText(), front);
});

scenario(
  'home: the lesson scroller buttons move the row by a card, both ways, and the arrow keys do the same',
  { route: 'home', viewport: DESKTOP },
  async ({ page }) => {
    const box = page
      .locator('[data-scroll-box]')
      .filter({ has: page.locator('[data-scroller]') })
      .first();
    const track = box.locator('[data-scroller]');
    assert.equal(await track.locator('> a').count(), 10, 'ten lesson cards');
    await track.scrollIntoViewIfNeeded();
    const left = () => track.evaluate((t) => Math.round(t.scrollLeft));
    assert.equal(await left(), 0);
    await box.locator('[data-scroll="1"]').click();
    await page.waitForFunction(() => document.querySelector('[data-scroller]').scrollLeft > 100);
    const one = await left();
    await box.locator('[data-scroll="1"]').click();
    await page.waitForFunction((x) => document.querySelector('[data-scroller]').scrollLeft > x + 100, one);
    await box.locator('[data-scroll="-1"]').click();
    await page.waitForFunction((x) => Math.abs(document.querySelector('[data-scroller]').scrollLeft - x) < 4, one);
    await box.locator('[data-scroll="-1"]').click();
    await page.waitForFunction(() => document.querySelector('[data-scroller]').scrollLeft === 0);
    await track.focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('[data-scroller]').scrollLeft > 100);
    await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(() => document.querySelector('[data-scroller]').scrollLeft === 0);
  },
);

scenario(
  'home: on a phone the lesson scroller has no buttons but swipes and answers the arrow keys',
  { route: 'home' },
  async ({ page }) => {
    const box = page
      .locator('[data-scroll-box]')
      .filter({ has: page.locator('[data-scroller]') })
      .first();
    assert.equal(await box.locator('.scroller-nav').isVisible(), false);
    const track = box.locator('[data-scroller]');
    await track.scrollIntoViewIfNeeded();
    assert.ok((await track.evaluate((t) => t.scrollWidth - t.clientWidth)) > 500, 'there is more to scroll to');
    await track.focus();
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('[data-scroller]').scrollLeft > 100);
  },
);

const openCount = (page) => page.locator('.acc details[open]').count();

scenario('home: the FAQ accordion opens one answer at a time', { route: 'home' }, async ({ page }) => {
  const items = page.locator('.acc details');
  assert.equal(await items.count(), 4);
  assert.equal(await openCount(page), 0);
  await items.nth(0).locator('summary').click();
  assert.equal(await openCount(page), 1);
  assert.equal(await items.nth(0).getAttribute('open'), '');
  await items.nth(2).locator('summary').click();
  assert.equal(await openCount(page), 1, 'opening a second answer closes the first');
  assert.equal(await items.nth(0).getAttribute('open'), null);
  assert.equal(await items.nth(2).getAttribute('open'), '');
  assert.ok(await items.nth(2).locator('.acc-body').isVisible());
  await items.nth(2).locator('summary').click();
  assert.equal(await openCount(page), 0, 'a second press closes it again');
});

scenario(
  'faq: the full list also opens one answer at a time and keeps working after a language switch',
  { route: 'faq' },
  async ({ page }) => {
    const items = page.locator('.acc details');
    const n = await items.count();
    assert.ok(n > 4);
    for (const i of [0, n - 1, 1]) {
      await items.nth(i).locator('summary').click();
      assert.equal(await openCount(page), 1);
      assert.equal(await items.nth(i).getAttribute('open'), '');
    }
    await switchLang(page, 'kk');
    assert.equal(await openCount(page), 0);
    await items.nth(3).locator('summary').click();
    await items.nth(4).locator('summary').click();
    assert.equal(await openCount(page), 1);
  },
);

/* ───── 4. Level test ───── */

/** What the two tests contain, in a language: correct answers, the lesson behind each question, level titles. */
const quizSpec = (code) =>
  inLang(code, () =>
    quizContent.tests().map((t) => ({
      name: t.name,
      correct: t.questions.map((q) => q.correct),
      lessons: t.questions.map((q) => q.lesson?.to ?? null),
      levels: t.levels.map((l) => ({ title: l.title, program: l.program.to, minScore: l.minScore })),
      question: t.questions.map((q) => q.question),
    })),
  );
const lessonNames = (code) => inLang(code, () => Object.fromEntries(lessonContent.lessons().map((l) => [l.id, l.name])));

/** Thresholds written down from the brief: beginner 0-3 / 4-7 / 8-10, tasheeh 0-4 / 5-7 / 8-10. */
const levelIndex = (test, score) => (test === 0 ? (score < 4 ? 0 : score < 8 ? 1 : 2) : score < 5 ? 0 : score < 8 ? 1 : 2);

const IDK = 'idk';
/** `score` right answers first, then the rest answered wrongly (a real wrong option, or "I do not know"). */
const picks = (spec, score, rest = 'wrong') => spec.correct.map((c, i) => (i < score ? c : rest === IDK ? 9 : (c + 1) % 3));

const quizHeading = (page) => page.locator('#quiz-h').innerText();
const answerSelector = (k) => (k === 9 ? '.quiz-idk' : `.quiz-opt[data-answer="${k}"]`);

const startQuiz = async (page, index) => {
  await page.locator(`[data-pick="${index}"]`).click();
  await page.waitForSelector('.quiz-q');
};

const answerOne = async (page, k) => {
  await page.locator(answerSelector(k)).click();
  await page.waitForSelector('[data-act="next"]');
};

const nextOne = async (page) => {
  await page.locator('[data-act="next"]').click();
  await page.waitForSelector('[data-act="next"]', { state: 'detached' });
};

/** Answers the questions of the chosen test in order and presses on to the result. */
const playQuiz = async (page, index, answers) => {
  await startQuiz(page, index);
  for (const k of answers) {
    await answerOne(page, k);
    await nextOne(page);
  }
  await page.waitForSelector('.quiz-result');
};

/** Distinct lessons of the wrongly answered questions, in order of first appearance. */
const weakOf = (spec, answers) => {
  const ids = [];
  spec.correct.forEach((c, i) => {
    if (answers[i] !== c && spec.lessons[i] && !ids.includes(spec.lessons[i])) ids.push(spec.lessons[i]);
  });
  return ids;
};

const waMessage = (page) =>
  page.evaluate(() => {
    const a = document.querySelector('.quiz-rest a[href^="https://wa.me/"]');
    return { href: a.getAttribute('href'), target: a.target, rel: a.rel, shown: a.textContent.trim() };
  });

/** The result screen must show exactly what the brief says for these answers. */
const checkResult = async (page, code, index, answers) => {
  const spec = quizSpec(code)[index];
  const names = lessonNames(code);
  const score = answers.filter((k, i) => k === spec.correct[i]).length;
  const level = spec.levels[levelIndex(index, score)];
  const label = `test ${index}, score ${score}`;
  assert.equal(await page.locator('.quiz-score b').innerText(), String(score), `${label}: the score`);
  assert.equal(await page.locator('.quiz-dots i.on').count(), score, `${label}: one dot per right answer`);
  assert.equal(await quizHeading(page), level.title, `${label}: the level`);
  assert.equal(await page.locator('.quiz-prog h3 a').getAttribute('href'), `#${level.program}`, `${label}: the recommended programme`);
  const prog = programContent.programs().find((p) => p.id === level.program);
  assert.equal(
    await page.locator('.quiz-prog h3 a').textContent(),
    inLang(code, () => programContent.programs().find((p) => p.id === level.program).name),
  );
  assert.deepEqual(
    JSON.parse(await page.locator('.quiz-prog a[data-prefill]').getAttribute('data-prefill')),
    prog.prefill,
    `${label}: the sign-up button carries the programme`,
  );
  const weak = weakOf(spec, answers);
  const chips = await page.locator('.quiz-rest .chips a').evaluateAll((a) => a.map((x) => [x.getAttribute('href'), x.textContent]));
  assert.deepEqual(
    chips,
    weak.map((id) => [`#${id}`, names[id]]),
    `${label}: lessons to repeat`,
  );
  assert.equal(await page.locator('.quiz-rest h3').count(), weak.length ? 1 : 0, `${label}: no "repeat" block without wrong answers`);
  const wa = await waMessage(page);
  const message =
    code === 'ru'
      ? `Ассаляму алейкум! Я прошла тест «${spec.name}» на сайте Swadreef Academy: ${score} из 10, «${level.title}».` +
        (weak.length ? ` Хочу повторить: ${weak.map((id) => names[id]).join(', ')}.` : '') +
        ' Помогите подобрать программу.'
      : `Ассаламу алейкум! Swadreef Academy сайтында «${spec.name}» тестін тапсырдым: 10-нан ${score}, «${level.title}».` +
        (weak.length ? ` Қайталағым келеді: ${weak.map((id) => names[id]).join(', ')}.` : '') +
        ' Бағдарлама таңдауға көмектесіңізші.';
  assert.equal(wa.href, `https://wa.me/${WA}?text=${encodeURIComponent(message)}`, `${label}: WhatsApp link is the encoded message`);
  assert.doesNotMatch(wa.href, /[\s«»]/, `${label}: nothing unencoded in the link`);
  assert.equal(new URL(wa.href).searchParams.get('text'), message);
  assert.equal(wa.target, '_blank');
  assert.match(wa.rel, /noopener/);
};

scenario(
  'test: the page offers both tests, then asks ten questions one at a time with a progress count',
  { route: 'test' },
  async ({ page }) => {
    assert.equal(await page.locator('[data-pick]').count(), 2);
    assert.equal(await page.locator('.quiz-test h2').first().innerText(), quizSpec('ru')[0].name);
    assert.equal(await page.locator('.quiz-test h2').last().innerText(), quizSpec('ru')[1].name);
    await startQuiz(page, 0);
    const spec = quizSpec('ru')[0];
    for (let i = 0; i < 10; i++) {
      assert.match(await page.locator('#quiz-count').textContent(), new RegExp(`^Вопрос ${i + 1} из 10$`));
      assert.equal(await quizHeading(page), spec.question[i]);
      assert.equal(await page.locator('.quiz-opt').count(), 3);
      assert.equal(await page.locator('.quiz-idk').count(), 1, 'the "I do not know" button is there before answering');
      assert.equal(await page.locator('[data-act="next"]').count(), 0, 'no way to skip ahead without answering');
      assert.equal(await page.locator('.quiz-bar i.done').count(), i);
      await answerOne(page, spec.correct[i]);
      assert.equal(await page.locator('.quiz-feedback.is-right').count(), 1);
      assert.equal(await page.locator('.quiz-idk').count(), 0);
      assert.equal(await page.locator('.quiz-bar i.done').count(), i + 1);
      assert.equal(await page.locator('[data-act="next"] span').innerText(), i === 9 ? 'Узнать результат' : 'Дальше');
      await nextOne(page);
    }
    assert.equal(await page.locator('.quiz-score b').innerText(), '10');
  },
);

scenario('test: beginner test, every score band from all wrong to all right', { route: 'test', viewport: DESKTOP }, async ({ page }) => {
  const spec = quizSpec('ru')[0];
  for (const score of [0, 3, 4, 7, 8, 10]) {
    const answers = picks(spec, score);
    await playQuiz(page, 0, answers);
    await checkResult(page, 'ru', 0, answers);
    await page.locator('.quiz-rest [data-act="change"]').click();
    await page.waitForSelector('[data-pick]');
  }
});

scenario('test: tasheeh test, every score band from all wrong to all right', { route: 'test', viewport: DESKTOP }, async ({ page }) => {
  const spec = quizSpec('ru')[1];
  for (const score of [0, 4, 5, 7, 8, 10]) {
    const answers = picks(spec, score);
    await playQuiz(page, 1, answers);
    await checkResult(page, 'ru', 1, answers);
    await page.locator('.quiz-rest [data-act="change"]').click();
    await page.waitForSelector('[data-pick]');
  }
});

scenario(
  'test: answering "I do not know" everywhere counts as wrong and lists every lesson to repeat',
  { route: 'test' },
  async ({ page }) => {
    for (const index of [0, 1]) {
      const answers = picks(quizSpec('ru')[index], 0, IDK);
      await playQuiz(page, index, answers);
      await checkResult(page, 'ru', index, answers);
      assert.equal(await page.locator('.quiz-score b').innerText(), '0');
      assert.ok((await page.locator('.quiz-rest .chips a').count()) >= 3, 'several lessons to repeat');
      await page.locator('.quiz-rest [data-act="change"]').click();
      await page.waitForSelector('[data-pick]');
    }
  },
);

scenario(
  'test: a mix of right, wrong and "I do not know" gives the matching score and repeat list',
  { route: 'test' },
  async ({ page }) => {
    for (const index of [0, 1]) {
      const spec = quizSpec('ru')[index];
      const answers = spec.correct.map((c, i) => (i % 3 === 0 ? c : i % 3 === 1 ? (c + 2) % 3 : 9));
      await playQuiz(page, index, answers);
      await checkResult(page, 'ru', index, answers);
      await page.locator('.quiz-rest [data-act="change"]').click();
      await page.waitForSelector('[data-pick]');
    }
  },
);

scenario('test: the Kazakh result texts, level and WhatsApp message', { route: 'test', lang: 'kk' }, async ({ page }) => {
  for (const [index, score] of [
    [0, 6],
    [1, 9],
  ]) {
    const answers = picks(quizSpec('kk')[index], score);
    await playQuiz(page, index, answers);
    await checkResult(page, 'kk', index, answers);
    await page.locator('.quiz-rest [data-act="change"]').click();
    await page.waitForSelector('[data-pick]');
  }
});

scenario('test: an answer cannot be changed once given, and the previous answers can be looked at', { route: 'test' }, async ({ page }) => {
  const spec = quizSpec('ru')[0];
  await startQuiz(page, 0);
  const wrong = (spec.correct[0] + 1) % 3;
  await answerOne(page, wrong);
  assert.equal(await page.locator('.quiz-opt.is-wrong').getAttribute('data-answer'), String(wrong));
  assert.equal(await page.locator('.quiz-opt.is-right').getAttribute('data-answer'), String(spec.correct[0]));
  assert.equal(await page.locator('.quiz-feedback.is-right').count(), 0);
  const feedback = await page.locator('.quiz-feedback').innerText();
  // press the right option and the "I do not know" place anyway, as a finger would
  await tap(page.locator(answerSelector(spec.correct[0])));
  await tap(page.locator(answerSelector((wrong + 1) % 3 === spec.correct[0] ? (wrong + 2) % 3 : (wrong + 1) % 3)));
  assert.equal(await page.locator('.quiz-opt.is-wrong').getAttribute('data-answer'), String(wrong), 'the first answer stays');
  assert.equal(await page.locator('.quiz-feedback').innerText(), feedback);
  assert.equal(await page.evaluate(() => JSON.parse(sessionStorage.getItem('sw-v2')).quiz.answers.length), 1);
  assert.equal(await page.locator('.quiz-opt[aria-disabled="true"]').count(), 3, 'options are marked as locked');
  await nextOne(page);
  await answerOne(page, spec.correct[1]);
  await page.locator('[data-act="prev"]').click();
  await page.waitForSelector('.quiz-opt.is-wrong');
  assert.match(await page.locator('#quiz-count').textContent(), /^Вопрос 1 из 10$/);
  assert.equal(
    await page.locator('.quiz-opt.is-wrong').getAttribute('data-answer'),
    String(wrong),
    'the earlier answer is shown as it was given',
  );
  await tap(page.locator(answerSelector(spec.correct[0])));
  assert.equal(
    await page.locator('.quiz-opt.is-wrong').getAttribute('data-answer'),
    String(wrong),
    'it cannot be changed from here either',
  );
  assert.equal(await page.locator('[data-act="prev"]').count(), 0, 'no previous question before the first');
  await page.locator('[data-act="next"]').click();
  await page.waitForFunction(() => document.querySelector('#quiz-count').textContent.includes('2'));
  assert.match(await page.locator('#quiz-count').textContent(), /^Вопрос 2 из 10$/);
  assert.equal(await page.locator('.quiz-opt.is-right').count(), 1, 'the second question shows its answer');
});

scenario('test: reloading in the middle keeps the test, the progress and the given answers', { route: 'test' }, async ({ page }) => {
  const spec = quizSpec('ru')[1];
  await startQuiz(page, 1);
  for (let i = 0; i < 3; i++) {
    await answerOne(page, i === 1 ? (spec.correct[i] + 1) % 3 : spec.correct[i]);
    await nextOne(page);
  }
  await answerOne(page, spec.correct[3]); // answered, "next" not pressed yet
  await page.reload();
  await page.waitForSelector('.quiz-q');
  assert.match(await page.locator('#quiz-count').textContent(), /^Вопрос 4 из 10$/);
  assert.equal(await page.locator('.quiz-meta span').first().textContent(), spec.name);
  assert.equal(await page.locator('.quiz-opt.is-right').getAttribute('data-answer'), String(spec.correct[3]), 'the given answer is shown');
  await page.locator('[data-act="prev"]').click();
  await page.waitForSelector('.quiz-opt.is-right');
  assert.match(await page.locator('#quiz-count').textContent(), /^Вопрос 3 из 10$/, 'the earlier questions are still answered');
  await page.locator('[data-act="prev"]').click();
  await page.waitForSelector('.quiz-opt.is-wrong');
  assert.equal(
    await page.locator('.quiz-opt.is-wrong').getAttribute('data-answer'),
    String((spec.correct[1] + 1) % 3),
    'a wrong answer is remembered too',
  );
});

scenario(
  'test: reloading on the result keeps the result, and the home page then offers "see my result"',
  { route: 'test' },
  async ({ page }) => {
    const spec = quizSpec('ru')[0];
    const answers = picks(spec, 6);
    await playQuiz(page, 0, answers);
    await page.reload();
    await page.waitForSelector('.quiz-result');
    await checkResult(page, 'ru', 0, answers);
    await go(page, 'home');
    assert.equal(await page.locator('.teaser a.btn').innerText(), 'Посмотреть мой результат');
    await swap(page, () => page.locator('.teaser a.btn').click());
    assert.equal(await h1(page), RU_H1.test);
    await page.waitForSelector('.quiz-result');
    assert.equal(await page.locator('.quiz-score b').innerText(), '6');
  },
);

scenario('test: a damaged saved state does not break the page', { route: null }, async ({ page }) => {
  await page.goto(server.url + '#about');
  await page.evaluate(() => sessionStorage.setItem('sw-v2', JSON.stringify({ quiz: { test: 0, step: 99, answers: [1, 1, 'x', 2] } })));
  await page.reload();
  await page.waitForSelector('#main h1');
  await go(page, 'test');
  await page.waitForSelector('.quiz-q');
  assert.match(await page.locator('#quiz-count').textContent(), /^Вопрос 3 из 10$/, 'only the valid prefix of the answers is used');
  await page.evaluate(() => sessionStorage.setItem('sw-v2', '{broken'));
  await page.reload();
  await page.waitForSelector('[data-pick]');
  await page.evaluate(() => sessionStorage.setItem('sw-v2', JSON.stringify({ quiz: { test: 7, step: 2, answers: [0] } })));
  await page.reload();
  await page.waitForSelector('[data-pick]');
});

scenario('test: switching the language keeps the test, the question and the answers', { route: 'test' }, async ({ page }) => {
  const ru = quizSpec('ru')[0];
  const kk = quizSpec('kk')[0];
  await startQuiz(page, 0);
  await answerOne(page, (ru.correct[0] + 1) % 3);
  await nextOne(page);
  await answerOne(page, ru.correct[1]);
  await switchLang(page, 'kk');
  await page.waitForSelector('.quiz-q');
  assert.match(await page.locator('#quiz-count').textContent(), /^10 сұрақтың 2-і$/);
  assert.equal(await quizHeading(page), kk.question[1]);
  assert.equal(await page.locator('.quiz-opt.is-right').getAttribute('data-answer'), String(kk.correct[1]), 'the answer given stays');
  assert.equal(await page.locator('[data-act="next"] span').innerText(), 'Әрі қарай');
  await page.locator('[data-act="prev"]').click();
  await page.waitForSelector('.quiz-opt.is-wrong');
  assert.equal(await page.locator('.quiz-opt.is-wrong').getAttribute('data-answer'), String((kk.correct[0] + 1) % 3));
  await switchLang(page, 'ru');
  assert.equal(await quizHeading(page), ru.question[0]);
});

scenario('test: "change test" returns to the choice and a new test starts from the first question', { route: 'test' }, async ({ page }) => {
  const spec = quizSpec('ru')[0];
  await startQuiz(page, 0);
  await answerOne(page, spec.correct[0]);
  await nextOne(page);
  await page.locator('[data-act="change"]').click();
  await page.waitForSelector('[data-pick]');
  assert.ok(await activeIn(page, '[data-quiz]'), 'focus stays inside the test');
  await startQuiz(page, 1);
  assert.match(await page.locator('#quiz-count').textContent(), /^Вопрос 1 из 10$/);
  assert.equal(await page.locator('.quiz-opt.is-right, .quiz-opt.is-wrong').count(), 0);
  assert.equal(await page.locator('.quiz-meta span').first().textContent(), quizSpec('ru')[1].name);
});

scenario('test: the repeat chips and the programme button lead to the right pages', { route: 'test' }, async ({ page }) => {
  const spec = quizSpec('ru')[0];
  const answers = picks(spec, 2);
  await playQuiz(page, 0, answers);
  const first = weakOf(spec, answers)[0];
  await swap(page, () => page.locator('.quiz-rest .chips a').first().click());
  assert.equal(await hash(page), `#${first}`);
  assert.equal(await h1(page), lessonNames('ru')[first]);
  await swap(page, () => page.goBack());
  await page.waitForSelector('.quiz-result');
  await swap(page, () => page.locator('.quiz-prog .btn.ghost').click());
  assert.equal(await hash(page), `#${quizSpec('ru')[0].levels[0].program}`);
});

/* ───── 5. Enrolment ───── */

const OPTIONS = {
  ru: {
    program: ['Таджвид с нуля', 'Тасхих', 'Помогите выбрать'],
    format: ['Индивидуально', 'В группе', 'Пока не знаю'],
    language: ['Русский', 'Казахский'],
  },
  kk: {
    program: inLang('kk', () =>
      programContent
        .programs()
        .slice(0, 2)
        .map((p) => p.name),
    ).concat('Таңдауға көмектесіңіз'),
    format: ['Жеке', 'Топпен', 'Әлі білмеймін'],
    language: ['Орысша', 'Қазақша'],
  },
};
const DAYS = { ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'], kk: ['Жс', 'Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сн'] };

/** The request text the brief describes, written out by hand. */
const request = (code, { name = '', program = 2, format = 2, language = code === 'kk' ? 1 : 0, contact = '', time = '' } = {}) => {
  const o = OPTIONS[code];
  const ru = code === 'ru';
  return [
    ru ? 'Ассаляму алейкум! Хочу записаться в Swadreef Academy.' : 'Ассаламу алейкум! Swadreef Academy-ге жазылғым келеді.',
    name && (ru ? 'Имя: ' : 'Есімім: ') + name,
    (ru ? 'Программа: ' : 'Бағдарлама: ') + o.program[program],
    'Формат: ' + o.format[format],
    (ru ? 'Язык занятий: ' : 'Сабақ тілі: ') + o.language[language],
    contact && (ru ? 'Контакт: ' : 'Байланыс: ') + contact,
    time && (ru ? 'Удобное время: ' : 'Ыңғайлы уақыт: ') + time,
  ]
    .filter(Boolean)
    .join('\n');
};

const chosen = (page, name) => page.locator(`.enroll-form input[name="${name}"]:checked`).getAttribute('value');
const choose = (page, name, value) =>
  page
    .locator('.enroll-form label.choice')
    .filter({ has: page.locator(`input[name="${name}"][value="${value}"]`) })
    .click();
const recapRows = (page) => page.locator('[data-recap]').allTextContents();
const sendHref = (page) => page.locator('[data-send]').getAttribute('href');
const sentText = async (page) => new URL(await sendHref(page)).searchParams.get('text');
const slot = (page, day, time) => page.locator(`[data-slots] [data-slot="${day}|${time}"]`);
const slotsOn = (page) => page.locator('[data-slots] [data-slot][aria-pressed="true"]').evaluateAll((b) => b.map((x) => x.dataset.slot));
const siteData = await import('../site/js/content/site.js');

const PRICE_LINE = {
  ru: (f) =>
    [
      `${siteData.DATA.month} за 8 уроков в месяц`,
      `${siteData.DATA.group} в месяц`,
      `Группа ${siteData.DATA.group} в месяц или ${siteData.DATA.lesson} за индивидуальный урок`,
    ][f],
};

scenario('enrolment: the form opens with its defaults and a ready request', { route: 'contact' }, async ({ page }) => {
  assert.equal(await page.locator('.enroll-form fieldset').count(), 5);
  assert.equal(await page.locator('.enroll-form input[type="radio"]').count(), 8);
  assert.equal(await chosen(page, 'program'), '2');
  assert.equal(await chosen(page, 'format'), '2');
  assert.equal(await chosen(page, 'lessonLang'), '0');
  assert.deepEqual(await page.locator('.enroll-form input[name="program"] + span').allTextContents(), OPTIONS.ru.program);
  assert.deepEqual(await page.locator('.enroll-form input[name="format"] + span').allTextContents(), OPTIONS.ru.format);
  assert.deepEqual(await page.locator('.enroll-form input[name="lessonLang"] + span').allTextContents(), OPTIONS.ru.language);
  assert.equal(await page.locator('#enroll-name').inputValue(), '');
  assert.equal(await page.locator('#enroll-contact').inputValue(), '');
  assert.deepEqual(await recapRows(page), ['Помогите выбрать', 'Пока не знаю', 'Русский', 'согласуем в чате']);
  assert.equal(await page.locator('[data-price]').textContent(), PRICE_LINE.ru(2));
  assert.equal(await sentText(page), request('ru'));
  assert.equal(await sendHref(page), `https://wa.me/${WA}?text=${encodeURIComponent(request('ru'))}`);
  assert.equal(await page.locator('[data-send]').getAttribute('target'), '_blank');
  assert.match(await page.locator('[data-send]').getAttribute('rel'), /noopener/);
  assert.equal(await page.locator('[data-slots] [data-slot]').count(), 19, 'the free windows of the week are offered');
  assert.equal(await page.locator('#dock').evaluate((d) => d.classList.contains('on')), false, 'no floating button on the form itself');
});

scenario(
  'enrolment: in Kazakh the defaults, recap and request are Kazakh and the lesson language is Kazakh',
  { route: 'contact', lang: 'kk' },
  async ({ page }) => {
    assert.equal(await chosen(page, 'lessonLang'), '1');
    assert.deepEqual(await recapRows(page), [OPTIONS.kk.program[2], OPTIONS.kk.format[2], 'Қазақша', 'чатта келісеміз']);
    assert.equal(await sentText(page), request('kk'));
    await page.locator('#enroll-name').fill('Ada Lovelace');
    assert.equal(await sentText(page), request('kk', { name: 'Ada Lovelace' }));
  },
);

scenario(
  'enrolment: choosing options updates the recap, the price line and the WhatsApp link at once',
  { route: 'contact', viewport: DESKTOP },
  async ({ page }) => {
    await choose(page, 'program', 1);
    await choose(page, 'format', 0);
    await choose(page, 'lessonLang', 1);
    assert.deepEqual(await recapRows(page), ['Тасхих', 'Индивидуально', 'Казахский', 'согласуем в чате']);
    assert.equal(await page.locator('[data-price]').textContent(), PRICE_LINE.ru(0));
    assert.equal(await sentText(page), request('ru', { program: 1, format: 0, language: 1 }));
    await choose(page, 'format', 1);
    assert.equal(await page.locator('[data-price]').textContent(), PRICE_LINE.ru(1));
    await choose(page, 'program', 0);
    await choose(page, 'lessonLang', 0);
    assert.deepEqual(await recapRows(page), ['Таджвид с нуля', 'В группе', 'Русский', 'согласуем в чате']);
    assert.equal(await sentText(page), request('ru', { program: 0, format: 1, language: 0 }));
    assert.equal(await page.locator('.enroll-form input:checked').count(), 3, 'one choice per question');
  },
);

scenario('enrolment: the radio groups work from the keyboard', { route: 'contact', viewport: DESKTOP }, async ({ page }) => {
  await page.locator('input[name="program"][value="2"]').focus();
  await page.keyboard.press('ArrowUp');
  assert.equal(await chosen(page, 'program'), '1');
  assert.equal((await recapRows(page))[0], 'Тасхих');
  await page.keyboard.press('ArrowUp');
  assert.equal(await chosen(page, 'program'), '0');
  assert.equal(await sentText(page), request('ru', { program: 0 }));
});

scenario(
  'enrolment: the sign-up button of each programme page pre-selects its programme and format',
  { route: 'tajweed' },
  async ({ page }) => {
    const cases = [
      ['tajweed', 0, 2],
      ['tasheeh', 1, 2],
      ['individual', 2, 0],
      ['group', 2, 1],
    ];
    for (const [id, program, format] of cases) {
      if ((await hash(page)) !== `#${id}`) await go(page, id);
      await swap(page, () => page.locator('.page-head .actions a[href="#contact"]').click());
      assert.equal(await h1(page), RU_H1.contact);
      assert.equal(await chosen(page, 'program'), String(program), `${id}: programme`);
      assert.equal(await chosen(page, 'format'), String(format), `${id}: format`);
      assert.equal(await sentText(page), request('ru', { program, format }), `${id}: request`);
      await swap(page, () => page.goBack());
    }
  },
);

scenario(
  'enrolment: programme cards and price cards pre-select too, and a plain link leaves the choice alone',
  { route: 'home', viewport: DESKTOP },
  async ({ page }) => {
    const cards = page.locator('.progs > li');
    assert.equal(await cards.count(), 4);
    await swap(page, () => cards.nth(1).locator('a[href="#contact"]').click());
    assert.equal(await chosen(page, 'program'), '1');
    assert.equal(await chosen(page, 'format'), '2');
    await go(page, 'price');
    const prices = page.locator('.prices > li');
    assert.equal(await prices.count(), 3);
    await swap(page, () => prices.nth(2).locator('a[href="#contact"]').click());
    assert.equal(await chosen(page, 'format'), '1', 'the group price card selects the group');
    assert.equal(await chosen(page, 'program'), '2', 'a price card carries "help me choose", as the academy set it');
    await go(page, 'about');
    await swap(page, () => tap(page.locator('#top .top-side a[href="#contact"]')));
    assert.equal(await chosen(page, 'format'), '1', 'a plain sign-up link does not reset the choices');
  },
);

scenario('enrolment: the choices stay while the tab lives, through other pages and a reload', { route: 'contact' }, async ({ page }) => {
  await choose(page, 'program', 0);
  await choose(page, 'format', 1);
  await go(page, 'faq');
  await go(page, 'contact');
  assert.equal(await chosen(page, 'program'), '0');
  assert.equal(await chosen(page, 'format'), '1');
  await page.reload();
  await page.waitForSelector('.enroll-form');
  assert.equal(await chosen(page, 'program'), '0');
  assert.equal(await chosen(page, 'format'), '1');
  assert.deepEqual((await recapRows(page)).slice(0, 2), ['Таджвид с нуля', 'В группе']);
});

scenario(
  'enrolment: time slots - at most two, one per day, the oldest is replaced with a notice',
  { route: 'contact', viewport: DESKTOP },
  async ({ page }) => {
    const notice = page.locator('.slot-replaced');
    await slot(page, 1, '11:00').click();
    assert.deepEqual(await slotsOn(page), ['1|11:00']);
    assert.equal(await chosen(page, 'format'), '0', 'a time slot means individual lessons');
    assert.equal((await recapRows(page))[3], 'Пн 11:00');
    assert.equal(await page.locator('[data-price]').textContent(), PRICE_LINE.ru(0));
    assert.equal(await page.locator('.slot-note b').textContent(), 'Вы выбрали: Пн 11:00');
    assert.equal(await notice.count(), 0);
    await slot(page, 2, '12:00').click();
    assert.deepEqual(await slotsOn(page), ['1|11:00', '2|12:00']);
    assert.equal((await recapRows(page))[3], 'Пн 11:00, Вт 12:00');
    assert.equal(await sentText(page), request('ru', { format: 0, time: 'Пн 11:00, Вт 12:00' }));
    await slot(page, 4, '09:00').click();
    assert.deepEqual(await slotsOn(page), ['2|12:00', '4|09:00'], 'a third slot drops the oldest');
    assert.equal(await notice.textContent(), 'Можно выбрать два времени, поэтому Пн 11:00 убрали.');
    assert.equal((await recapRows(page))[3], 'Вт 12:00, Чт 09:00');
    await slot(page, 2, '13:00').click();
    assert.deepEqual(await slotsOn(page), ['2|13:00', '4|09:00'], 'a second slot on the same day replaces the first of that day');
    assert.equal(await notice.textContent(), 'Можно выбрать два времени, поэтому Вт 12:00 убрали.');
    assert.equal(await page.locator('.slot-note b').textContent(), 'Вы выбрали: Чт 09:00, Вт 13:00');
    await slot(page, 4, '09:00').click();
    assert.deepEqual(await slotsOn(page), ['2|13:00'], 'pressing a chosen slot unchooses it');
    await slot(page, 2, '13:00').click();
    assert.deepEqual(await slotsOn(page), []);
    assert.equal((await recapRows(page))[3], 'согласуем в чате');
    assert.equal(await page.locator('.slot-note b').count(), 0);
    assert.equal(await sentText(page), request('ru', { format: 0 }));
  },
);

scenario(
  'enrolment: the day buttons show the week, narrow it to one day and disable days without windows',
  { route: 'contact', viewport: DESKTOP },
  async ({ page }) => {
    const days = page.locator('.slot-days [data-day]');
    assert.equal(await days.count(), 7);
    assert.deepEqual(await days.locator('b').allTextContents(), ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], 'Monday first, Sunday last');
    assert.deepEqual(await days.locator('span').allTextContents(), [
      '6 окон',
      '5 окон',
      'нет окон',
      '2 окна',
      'нет окон',
      '3 окна',
      '3 окна',
    ]);
    assert.deepEqual(await days.evaluateAll((b) => b.map((x) => x.disabled)), [false, false, true, false, true, false, false]);
    assert.equal(await page.locator('.slot-week > li').count(), 5, 'the whole week lists only days with windows');
    await page.locator('.slot-days [data-day="4"]').click();
    assert.equal(await page.locator('[data-slots] [data-slot]').count(), 2);
    assert.equal(await page.locator('.slot-dayname').textContent(), 'Четверг');
    assert.equal(await page.locator('.slot-days [data-day="4"]').getAttribute('aria-pressed'), 'true');
    await slot(page, 4, '13:00').click();
    assert.equal(await page.locator('.slot-days [data-day="4"] svg').count(), 1, 'the day with a chosen slot is ticked');
    await page.locator('.slot-toggle[data-day="-1"]').click();
    assert.equal(await page.locator('.slot-week > li').count(), 5, '"whole week" brings the list back');
    assert.deepEqual(await slotsOn(page), ['4|13:00']);
    await page.locator('.slot-days [data-day="1"]').click();
    await page.locator('.slot-days [data-day="1"]').click();
    assert.equal(await page.locator('.slot-week > li').count(), 5, 'pressing the open day again shows the whole week');
  },
);

scenario(
  'enrolment: the group format swaps the slot picker for one text field and back',
  { route: 'contact', viewport: DESKTOP },
  async ({ page }) => {
    await slot(page, 1, '11:00').click();
    await choose(page, 'format', 1);
    assert.equal(await page.locator('[data-slots] [data-slot]').count(), 0);
    assert.equal(await page.locator('[data-slots] label').textContent(), 'Удобные дни и время');
    assert.equal(await page.locator('[data-slots] .hint').textContent(), 'Расписание группы сообщим до записи.');
    assert.equal((await recapRows(page))[3], 'согласуем в чате', 'a slot chosen before does not leak into a group request');
    await page.locator('#slot-free').fill('вторник вечером');
    assert.equal((await recapRows(page))[3], 'вторник вечером');
    assert.equal(await sentText(page), request('ru', { format: 1, time: 'вторник вечером' }));
    await choose(page, 'format', 0);
    assert.equal(await page.locator('[data-slots] [data-slot]').count(), 19, 'the picker comes back');
    assert.deepEqual(await slotsOn(page), ['1|11:00'], 'with the slot chosen before');
  },
);

scenario(
  'enrolment: a free-text time typed for a group is not sent invisibly after switching to individual lessons',
  { route: 'contact', viewport: DESKTOP },
  async ({ page }) => {
    await choose(page, 'format', 1);
    await page.locator('#slot-free').fill('вторник вечером');
    await choose(page, 'format', 0);
    const fieldShown = await page.locator('#slot-free').isVisible();
    const inRequest = (await sentText(page)).includes('вторник вечером');
    assert.equal(fieldShown, inRequest, 'what is sent must be what the visitor can see and edit');
  },
);

scenario(
  'enrolment: "other time" opens a text field, adds it to the request, and closing it clears it',
  { route: 'contact', viewport: DESKTOP },
  async ({ page }) => {
    const field = page.locator('#slot-free');
    assert.equal(await field.isVisible(), false);
    await page.locator('[data-other]').click();
    assert.equal(await page.locator('[data-other]').getAttribute('aria-expanded'), 'true');
    await field.fill('в субботу после 18:00');
    assert.equal((await recapRows(page))[3], 'в субботу после 18:00');
    await slot(page, 6, '09:00').click();
    assert.equal((await recapRows(page))[3], 'Сб 09:00, в субботу после 18:00');
    assert.equal(await field.inputValue(), 'в субботу после 18:00', 'choosing a slot keeps the typed text');
    await page.locator('[data-other]').click();
    assert.equal(await field.isVisible(), false);
    assert.equal((await recapRows(page))[3], 'Сб 09:00', 'closing clears the text');
    assert.equal(await sentText(page), request('ru', { format: 0, time: 'Сб 09:00' }));
  },
);

scenario(
  'enrolment: the WhatsApp link carries name, contact and time as the brief lists them, trimmed and encoded',
  { route: 'contact', viewport: DESKTOP },
  async ({ page }) => {
    const name = 'Ada Lovelace';
    const contact = '+7 700 000 00 00 & @ada #1';
    await page.locator('#enroll-name').fill(`   ${name}  `);
    await page.locator('#enroll-contact').fill(`  ${contact} `);
    await choose(page, 'program', 0);
    await slot(page, 1, '11:00').click();
    await slot(page, 6, '10:00').click();
    const expected = request('ru', { name, contact, program: 0, format: 0, time: 'Пн 11:00, Сб 10:00' });
    assert.equal(await sentText(page), expected);
    const href = await sendHref(page);
    assert.equal(href, `https://wa.me/${WA}?text=${encodeURIComponent(expected)}`);
    assert.doesNotMatch(href.split('?text=')[1], /[\s&#+@]/, 'special characters are encoded');
    assert.deepEqual(
      expected.split('\n').map((l) => l.split(':')[0]),
      ['Ассаляму алейкум! Хочу записаться в Swadreef Academy.', 'Имя', 'Программа', 'Формат', 'Язык занятий', 'Контакт', 'Удобное время'],
    );
    // markup typed into the fields is text, not page content
    await page.locator('#enroll-name').fill('<img src=x onerror=alert(1)> Ada');
    assert.equal(await page.locator('.enroll img, .enroll-recap img').count(), 0);
    assert.equal((await sentText(page)).split('\n')[1], 'Имя: <img src=x onerror=alert(1)> Ada');
    await page.locator('#enroll-name').fill('');
    await page.locator('#enroll-contact').fill('');
    assert.equal(
      await sentText(page),
      request('ru', { program: 0, format: 0, time: 'Пн 11:00, Сб 10:00' }),
      'empty fields leave their lines out',
    );
  },
);

scenario(
  'enrolment: name and contact live only in memory - never in localStorage or sessionStorage - and survive a language switch',
  { route: 'contact' },
  async ({ page }) => {
    await page.locator('#enroll-name').fill('Ada Lovelace');
    await page.locator('#enroll-contact').fill('ada@example.com');
    await choose(page, 'program', 1);
    const dump = () => page.evaluate(() => JSON.stringify({ l: { ...localStorage }, s: { ...sessionStorage } }));
    const all = await dump();
    assert.doesNotMatch(all, /Ada|Lovelace|ada@example/);
    assert.match(all, /enroll/, 'the choices themselves are kept for the tab');
    await switchLang(page, 'kk');
    assert.equal(await page.locator('#enroll-name').inputValue(), 'Ada Lovelace', 'typed text survives the language switch');
    assert.equal(await page.locator('#enroll-contact').inputValue(), 'ada@example.com');
    assert.equal(await chosen(page, 'program'), '1');
    assert.equal((await sentText(page)).split('\n')[1], 'Есімім: Ada Lovelace');
    assert.doesNotMatch(await dump(), /Ada|Lovelace|ada@example/);
    await page.reload();
    await page.waitForSelector('.enroll-form');
    assert.equal(await page.locator('#enroll-name').inputValue(), '', 'after a reload nothing typed is remembered');
    assert.doesNotMatch(await dump(), /Ada|Lovelace|ada@example/);
  },
);

scenario(
  'enrolment: "copy the text" copies the request and points to Instagram',
  { route: 'contact', context: { permissions: ['clipboard-read', 'clipboard-write'] } },
  async ({ page }) => {
    await page.locator('#enroll-name').fill('Ada Lovelace');
    await choose(page, 'program', 0);
    await page.locator('[data-copy]').click();
    await page.waitForSelector('[data-copy-out] a');
    assert.match(await page.locator('[data-copy-out]').textContent(), /^Скопировано\. Вставьте текст в директ\s*@swadreef\.academy$/);
    assert.equal(await page.locator('[data-copy-out] a').getAttribute('href'), 'https://www.instagram.com/swadreef.academy');
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), request('ru', { name: 'Ada Lovelace', program: 0 }));
    await choose(page, 'format', 0);
    assert.equal(await page.locator('[data-copy-out]').textContent(), '', 'a stale "copied" note is removed when the request changes');
  },
);

scenario(
  'enrolment: when the clipboard is refused the text is shown in a selected text box',
  {
    route: 'contact',
    init: () => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => Promise.reject(new DOMException('no', 'NotAllowedError')) },
      });
    },
  },
  async ({ page }) => {
    await page.locator('#enroll-name').fill('Ada Lovelace');
    await page.locator('[data-copy]').click();
    await page.waitForSelector('#enroll-text');
    const area = page.locator('#enroll-text');
    assert.equal(await area.inputValue(), request('ru', { name: 'Ada Lovelace' }));
    assert.equal(await page.locator('label[for="enroll-text"]').textContent(), 'Текст заявки');
    assert.equal(await area.evaluate((a) => a.readOnly), true);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'enroll-text', 'the box has focus');
    assert.equal(
      await area.evaluate((a) => a.selectionEnd - a.selectionStart),
      (await area.inputValue()).length,
      'and the whole text is selected',
    );
  },
);

scenario(
  'enrolment: without a clipboard at all the text box appears as well',
  {
    route: 'contact',
    lang: 'kk',
    init: () => {
      Object.defineProperty(navigator, 'clipboard', { value: undefined });
    },
  },
  async ({ page }) => {
    await page.locator('[data-copy]').click();
    await page.waitForSelector('#enroll-text');
    assert.equal(await page.locator('#enroll-text').inputValue(), request('kk'));
    assert.equal(await page.locator('label[for="enroll-text"]').textContent(), 'Өтінім мәтіні');
  },
);

scenario('enrolment: pressing Enter in a field does not submit or leave the page', { route: 'contact' }, async ({ page }) => {
  await page.locator('#enroll-name').fill('Ada Lovelace');
  await page.keyboard.press('Enter');
  assert.equal(await hash(page), '#contact');
  assert.equal(await page.locator('#enroll-name').inputValue(), 'Ada Lovelace');
  assert.equal(page.url().includes('?'), false);
});

scenario('enrolment: the direct contacts and "what happens next" are on the page', { route: 'contact' }, async ({ page }) => {
  assert.equal(await page.locator('.split.lean ol.steps li').count(), 4);
  const hrefs = await page.locator('.split.lean .card a').evaluateAll((a) => a.map((x) => x.href));
  assert.ok(hrefs.includes(`https://wa.me/${WA}`));
  assert.ok(hrefs.includes('https://www.instagram.com/swadreef.academy'));
});

test('enrolment: the Russian plural of "free windows" is right for every number', async () => {
  const { freeWindows } = await import('../site/js/content/enroll.js');
  const expected = {
    1: 'окно',
    2: 'окна',
    4: 'окна',
    5: 'окон',
    11: 'окон',
    12: 'окон',
    13: 'окон',
    14: 'окон',
    21: 'окно',
    22: 'окна',
    25: 'окон',
  };
  for (const [n, word] of Object.entries(expected)) assert.equal(freeWindows(Number(n)), `${n} ${word}`);
});

/* ───── 6. Price page time picker ───── */

scenario(
  'price: the slot picker has the same rules and "continue" carries the choice into the form',
  { route: 'price', viewport: DESKTOP },
  async ({ page }) => {
    assert.equal(await page.locator('[data-slots]').getAttribute('data-by-format'), '0');
    assert.equal(await page.locator('[data-slots] [data-slot]').count(), 19);
    await slot(page, 2, '09:00').click();
    await slot(page, 6, '15:00').click();
    await slot(page, 0, '13:00').click();
    assert.deepEqual(await slotsOn(page), ['6|15:00', '0|13:00']);
    assert.equal(await page.locator('.slot-replaced').textContent(), 'Можно выбрать два времени, поэтому Вт 09:00 убрали.');
    await slot(page, 6, '10:00').click();
    assert.deepEqual(await slotsOn(page), ['6|10:00', '0|13:00']);
    const next = page.locator('.time-next a');
    assert.equal(await next.getAttribute('href'), '#contact');
    assert.deepEqual(JSON.parse(await next.getAttribute('data-prefill')), { program: -1, format: 0 });
    await swap(page, () => next.click());
    assert.equal(await h1(page), RU_H1.contact);
    assert.equal(await chosen(page, 'format'), '0');
    assert.equal(await chosen(page, 'program'), '2', 'no programme was chosen, the default stays');
    assert.deepEqual(await slotsOn(page), ['6|10:00', '0|13:00'], 'the form shows the slots chosen on the price page');
    assert.equal((await recapRows(page))[3], 'Вс 13:00, Сб 10:00');
    assert.equal(await sentText(page), request('ru', { format: 0, time: 'Вс 13:00, Сб 10:00' }));
  },
);

scenario(
  'price: continuing keeps a programme chosen earlier and turns a group choice into individual',
  { route: 'tasheeh', viewport: DESKTOP },
  async ({ page }) => {
    await swap(page, () => page.locator('.page-head .actions a[href="#contact"]').click());
    await choose(page, 'format', 1);
    await go(page, 'price');
    assert.equal(await page.locator('[data-slots] [data-slot]').count(), 19, 'the price picker keeps its slots even for a group choice');
    await slot(page, 1, '16:00').click();
    await swap(page, () => page.locator('.time-next a').click());
    assert.equal(await chosen(page, 'program'), '1', 'Tasheeh stays chosen');
    assert.equal(await chosen(page, 'format'), '0');
    assert.deepEqual(await slotsOn(page), ['1|16:00']);
  },
);

scenario(
  'price: the slot picker works on a phone and the chosen slots survive a language switch',
  { route: 'price', viewport: PHONE },
  async ({ page }) => {
    await slot(page, 1, '12:00').click();
    await slot(page, 4, '13:00').click();
    assert.deepEqual(await slotsOn(page), ['1|12:00', '4|13:00']);
    await switchLang(page, 'kk');
    assert.deepEqual(await slotsOn(page), ['1|12:00', '4|13:00']);
    assert.equal(await page.locator('.slot-note b').textContent(), `Таңдағаныңыз: ${DAYS.kk[1]} 12:00, ${DAYS.kk[4]} 13:00`);
    await swap(page, () => page.locator('.time-next a').click());
    assert.equal(await sentText(page), request('kk', { format: 0, time: `${DAYS.kk[1]} 12:00, ${DAYS.kk[4]} 13:00` }));
  },
);

/* ───── 7. Cabinet, lessons, pictures, app page ───── */

scenario(
  'cabinet: a code that is too short is refused with a visible error and nothing is stored',
  { route: 'cabinet', viewport: DESKTOP },
  async ({ page }) => {
    await page.locator('#cab-code').fill('ZZZ999');
    await page.locator('[data-cab-form] button[type="submit"]').click();
    await page.waitForFunction(() => document.querySelector('#cab-err').textContent.trim().length > 0);
    assert.equal(await page.locator('#cab-code').getAttribute('aria-invalid'), 'true');
    assert.equal(
      await page.locator('#cab-err').evaluate((e) => getComputedStyle(e).color),
      'rgb(179, 38, 30)',
      'the error is set in the error colour',
    );
    assert.equal(await activeIn(page, '#cab-code'), true, 'focus returns to the field');
    assert.equal(await stored(page, 'sw-code'), null);
    assert.equal(await page.locator('#cab-title').count(), 0, 'the cabinet stays closed');
  },
);

scenario(
  'cabinet: the example opens without a code, survives a language switch and closes again',
  { route: 'cabinet', viewport: DESKTOP },
  async ({ page }) => {
    await page.locator('[data-cab-demo]').click();
    await page.waitForSelector('#cab-title');
    assert.equal(await activeIn(page, '#cab-title'), true, 'focus moves to the cabinet heading');
    assert.equal(await stored(page, 'sw-code'), null, 'the example leaves no code behind');
    await switchLang(page, 'kk');
    assert.equal(await page.locator('#cab-title').count(), 1, 'the cabinet is still open in Kazakh');
    await page.locator('[data-cab-exit]').first().click();
    await page.waitForSelector('#cab-code');
    assert.equal(await page.locator('#cab-title').count(), 0);
  },
);

scenario('lessons: the self-check marks the answer and explains it', { route: 'nun', viewport: DESKTOP }, async ({ page }) => {
  const box = page.locator('[data-quiz]').first();
  await box.scrollIntoViewIfNeeded();
  assert.equal((await box.locator('[data-quiz-out]').textContent()).trim(), '');
  await box.locator('.selfcheck-opt').first().click();
  assert.match(await box.getAttribute('data-result'), /^(right|wrong)$/);
  assert.equal(await box.locator('.selfcheck-opt[aria-pressed="true"]').count(), 1);
  assert.ok((await box.locator('[data-quiz-out]').textContent()).trim().length > 10, 'an explanation is shown');
});

scenario('lessons: every lesson page ends with one invitation, not two', { route: 'makhraj', viewport: DESKTOP }, async ({ page }) => {
  for (const id of ['makhraj', 'madd', 'waqf', 'topics']) {
    if (id !== 'makhraj') await go(page, id);
    assert.equal(await page.locator('#main a[href="#test"]').count(), 1, `${id}: one link to the level test`);
    assert.equal(await page.locator('#main .closing').count(), 0, `${id}: no second closing block`);
  }
});

scenario(
  'makhraj: the 3D viewer draws two models and exactly one view is selected',
  { route: 'makhraj', viewport: DESKTOP },
  async ({ page }) => {
    await page.locator('.mx-stage').scrollIntoViewIfNeeded();
    assert.equal(await page.locator('.mx-stage canvas').count(), 2);
    const views = page.locator('button[data-view]');
    assert.ok((await views.count()) >= 2);
    assert.equal(await page.locator('button[data-view][aria-pressed="true"]').count(), 1);
    assert.equal(await page.locator('.mx-stage').getAttribute('aria-pressed'), null, 'the stage itself is not a toggle');
    await page.locator('button[data-view="front"]').click();
    assert.equal(await page.locator('button[data-view="front"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('button[data-view][aria-pressed="true"]').count(), 1);
  },
);

scenario(
  'pictures: a lesson page opens whole on a phone, zooms on demand from its right edge and closes clean',
  { route: 'topics', viewport: PHONE },
  async ({ page }) => {
    await page.locator('.shot-btn').first().scrollIntoViewIfNeeded();
    await page.locator('.shot-btn').first().click();
    await page.waitForSelector('#sheet[open] .zoom-img');
    await page.waitForFunction(() => document.querySelector('.zoom-img').complete);
    const size = () =>
      page.evaluate(() => {
        const b = document.querySelector('#sheet .sheet-body');
        return { scroll: b.scrollWidth, client: b.clientWidth, left: b.scrollLeft };
      });
    const whole = await size();
    assert.ok(whole.scroll <= whole.client + 1, 'the picture fits the dialog');
    await page.locator('[data-sheet-zoom]').click();
    assert.equal(await page.locator('[data-sheet-zoom]').getAttribute('aria-pressed'), 'true');
    const big = await size();
    assert.ok(big.scroll > big.client + 50, 'the picture is enlarged');
    assert.ok(big.left + big.client >= big.scroll - 2, 'Arabic starts at the right: the view opens there');
    await page.keyboard.press('Escape');
    // the dialog's close event arrives a moment after it closes; the shared dialog is reset for its next use then
    await page.waitForFunction(
      () => !document.querySelector('#sheet').open && !document.querySelector('#sheet').classList.contains('sheet-wide'),
    );
  },
);

scenario('app page: a mushaf page opens full screen and Escape closes it', { route: 'qamar', viewport: DESKTOP }, async ({ page }) => {
  await page.locator('[data-mu-full]').first().scrollIntoViewIfNeeded();
  await page.locator('[data-mu-full]').first().click();
  await page.waitForSelector('dialog.mu-full[open]');
  assert.equal(await page.locator('dialog.mu-full [data-mu-zoom]').count(), 2);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('dialog.mu-full')?.open);
});

scenario(
  'phone: the sign-up bar appears after scrolling on home and stays away where it would cover controls',
  { route: 'home', viewport: PHONE },
  async ({ page }) => {
    const inert = () => page.evaluate(() => document.querySelector('#dock').inert);
    assert.equal(await inert(), true, 'hidden and out of the tab order at the top');
    await page.evaluate(() => scrollTo(0, 2400));
    await page.waitForFunction(() => !document.querySelector('#dock').inert);
    for (const id of ['cabinet', 'makhraj', 'test', 'contact']) {
      await go(page, id);
      await page.evaluate(() => scrollTo(0, 1600));
      await page.waitForTimeout(300);
      assert.equal(await inert(), true, `no bar on ${id}`);
    }
  },
);

scenario(
  'enrolment: name and contact come back when a new version of the page reloads it',
  {
    route: 'contact',
    viewport: DESKTOP,
    // A stand-in for the host: it keeps the snapshot across the reload, as claude.ai does for a published page.
    init: () => {
      const saved = JSON.parse(sessionStorage.getItem('qa-hot') || 'null');
      window.claude = {
        hot: {
          data: saved,
          snapshot: (read) => addEventListener('pagehide', () => sessionStorage.setItem('qa-hot', JSON.stringify(read()))),
          ready: (start) => start(saved ?? {}),
        },
      };
    },
  },
  async ({ page }) => {
    await page.locator('#enroll-name').fill('Ada Lovelace');
    await page.locator('#enroll-contact').fill('@ada.example');
    await page.reload();
    await page.waitForSelector('#enroll-name');
    assert.equal(await page.locator('#enroll-name').inputValue(), 'Ada Lovelace');
    assert.equal(await page.locator('#enroll-contact').inputValue(), '@ada.example');
  },
);
