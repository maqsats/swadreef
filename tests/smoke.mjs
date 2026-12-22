// Smoke check: loads every route in both languages at phone and desktop widths and reports page errors,
// console errors, failed requests, sideways scrolling, a missing or doubled h1 and leaked template values.
import { chromium } from 'playwright-core';
import { ROUTES } from '../site/js/routes.js';
import { startServer } from './server.mjs';
// Checks the address given on the command line, or serves site/ itself when there is none.
const server = process.argv[2] ? null : await startServer();
const base = process.argv[2] || server.url;
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
const errs = [];
let where = '';
p.on('pageerror', (e) => errs.push(`[${where}] pageerror: ${e.message}`));
p.on('console', (m) => {
  if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(`[${where}] console: ${m.text()}`);
});
p.on('requestfailed', (r) => {
  if (r.failure()?.errorText !== 'net::ERR_ABORTED') errs.push(`[${where}] failed: ${r.url()}`);
});
p.on('response', (r) => {
  if (r.status() >= 400) errs.push(`[${where}] ${r.status()} ${r.url()}`);
});
await p.goto(base, { waitUntil: 'networkidle' });
const routes = Object.keys(ROUTES).map((id) => '#' + id);
const widths = [320, 390, 1280];
for (const lang of ['ru', 'kk']) {
  await p.evaluate((l) => localStorage.setItem('sw-lang', l), lang);
  for (const r of routes) {
    where = lang + ' ' + r;
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(base + r, { waitUntil: 'load' });
    await p.reload({ waitUntil: 'networkidle' });
    const info = await p.evaluate(() => ({
      h1: document.querySelectorAll('main h1').length,
      len: document.querySelector('main').innerText.length,
      undef: /undefined|\[object Object\]|NaN/.test(document.body.innerText),
      title: document.title,
    }));
    if (info.h1 !== 1) errs.push(`[${where}] h1 count = ${info.h1}`);
    if (info.len < 200) errs.push(`[${where}] nearly empty page (${info.len} chars)`);
    if (info.undef) errs.push(`[${where}] "undefined"/NaN/[object Object] visible in text`);
    if (!info.title || /undefined/.test(info.title)) errs.push(`[${where}] bad document title "${info.title}"`);
    for (const width of widths) {
      await p.setViewportSize({ width, height: 844 });
      await p.waitForTimeout(120);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 1) errs.push(`[${where}] sideways scroll of ${over}px at ${width}px`);
    }
  }
}
console.log(routes.length + ' routes x 2 languages checked');
console.log(errs.join('\n') || 'no errors');
await b.close();
server?.close();
process.exit(errs.length ? 1 : 0);
