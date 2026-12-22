// Accessibility scan with axe-core over every route, phone and desktop, both languages.
// Usage: node tests/a11y.mjs [baseUrl]   (prints one line per violation, exits 1 if any are serious or critical)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { ROUTES } from '../site/js/routes.js';
import { startServer } from './server.mjs';

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const server = process.argv[2] ? null : await startServer();
const base = process.argv[2] || server.url;
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const seen = new Map();
let bad = 0;

for (const [name, viewport] of [
  ['phone', { width: 390, height: 844 }],
  ['desktop', { width: 1440, height: 900 }],
]) {
  for (const lang of ['ru', 'kk']) {
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
    await context.addInitScript((l) => localStorage.setItem('sw-lang', l), lang);
    const page = await context.newPage();
    await page.goto(base, { waitUntil: 'networkidle' });
    const routes = Object.keys(ROUTES).map((id) => '#' + id);
    for (const route of routes) {
      await page.goto(base + route, { waitUntil: 'load' });
      await page.waitForFunction((r) => (location.hash || '#home') === r, route);
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(axeSource);
      const result = await page.evaluate(() => window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] }));
      for (const v of result.violations) {
        for (const node of v.nodes) {
          const key = `${v.id}|${node.target.join(' ')}|${node.any?.[0]?.message || ''}`;
          const entry = seen.get(key) || {
            impact: v.impact,
            id: v.id,
            help: v.help,
            target: node.target.join(' '),
            detail: node.any?.[0]?.message || node.failureSummary,
            where: new Set(),
          };
          entry.where.add(`${name}/${lang}${route}`);
          seen.set(key, entry);
        }
      }
    }
    await context.close();
  }
}
await browser.close();
server?.close();

const order = ['critical', 'serious', 'moderate', 'minor'];
const rows = [...seen.values()].sort((a, b) => order.indexOf(a.impact) - order.indexOf(b.impact));
for (const r of rows) {
  if (r.impact === 'critical' || r.impact === 'serious') bad++;
  const where = [...r.where];
  console.log(
    `[${r.impact}] ${r.id}: ${r.help}\n    ${r.target}\n    ${String(r.detail).replace(/\s+/g, ' ').slice(0, 220)}\n    on ${where.length} page(s), e.g. ${where.slice(0, 3).join(', ')}`,
  );
}
console.log(`\n${rows.length} distinct findings, ${bad} serious or critical`);
process.exit(bad ? 1 : 0);
