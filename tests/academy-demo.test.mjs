// The demo build: the same app with everything in the browser, served from a sub-folder the way GitHub Pages does it.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanUp, DEMO_DIST, launch, visitor } from './academy-kit.mjs';
import { startServer } from './server.mjs';

let browser;
let site;
let url;
let dir;
before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'academy-pages-'));
  cpSync(DEMO_DIST, join(dir, 'swadreef', 'academy'), { recursive: true });
  [browser, site] = await Promise.all([launch(), startServer(dir)]);
  url = site.url + 'swadreef/academy/';
});
after(async () => {
  await cleanUp(browser);
  site?.close();
  rmSync(dir, { recursive: true, force: true });
});

const be = (page, who) => page.locator('.demo-bar').getByRole('button', { name: who, exact: true }).click();

describe('the demo', { concurrency: 3, timeout: 60000 }, () => {
  it('a visitor is both the student and the teacher; nothing is lost on a reload; starting over', async () => {
    const page = await visitor(browser, url, { size: 'phone' });
    await page.button('Я ученица').click();
    await page.getByRole('heading', { name: 'Ассаляму алейкум, Амина' }).waitFor();
    await page.locator('[data-task]', { hasText: 'Фатиха' }).click();
    await page.button('Записать чтение').click();
    await page.locator('.rec').waitFor();
    await page.waitForTimeout(1300);
    await page.button('Закончить').click();
    await page.button('Отправить устазе').click();
    await page.toast('Запись у устазы');
    await page.reload();
    await page.locator('.view-head .badge.sent').waitFor();

    await be(page, 'Устаза');
    await page.getByText('4 записи ждут').waitFor();
    await page.go('tasks');
    await page.locator('[data-review]', { hasText: 'Фатиха' }).click();
    await page.button('Слушать').first().click();
    await page.button('Пауза').first().waitFor();
    await page.button('МашаАллах, очень хорошо!').click();
    await page.button('Принять').click();
    await page.toast('Разбор у ученицы');
    await be(page, 'Ученица');
    await page.getByRole('heading', { name: 'Ассаляму алейкум, Амина' }).waitFor();
    assert.equal(await page.locator('.task-row', { hasText: 'Новый разбор' }).count(), 2);

    await page.button('Начать демо заново').click();
    await page.dialog.getByRole('button', { name: 'Начать заново' }).click();
    await page.toast('Демо начато заново');
    await page.locator('.task-row', { hasText: 'Фатиха' }).waitFor();
    await page.done();
  });

  it('two tabs: the teacher adds a student, whose link opens in the other tab', async () => {
    const page = await visitor(browser, url);
    await page.button('Я устаза').click();
    await page.locator('.app').waitFor();
    await page.go('students/new');
    await page.dialog.getByLabel('Имя').fill('Grace Hopper');
    await page.button('Добавить и получить ссылку').click();
    const link = await page.locator('[data-link]').inputValue();
    assert.ok(link.startsWith(url + '#/join/'), link);
    const tab = await page.context().newPage();
    await tab.goto(link);
    await tab.getByLabel('Телефон или email для входа').fill('grace@example.com');
    await tab.getByLabel('Пароль', { exact: true }).fill('three plain words');
    await tab.getByRole('button', { name: 'Открыть кабинет' }).click();
    await tab.getByRole('heading', { name: 'Ассаляму алейкум, Grace Hopper' }).waitFor();
    await page.dialog.getByRole('button', { name: 'Закрыть' }).click();
    await page.go('students');
    await page.locator('.person', { hasText: 'Grace Hopper' }).waitFor(); // the teacher is still the teacher in her tab
    await page.done();
  });

  it('two tabs agree on every lesson; invented phones and rooms open nothing', async () => {
    const page = await visitor(browser, url);
    await page.button('Я ученица').click();
    await page.locator('.lesson').waitFor();
    const tab = await page.context().newPage();
    await tab.goto(url);
    await tab.getByRole('button', { name: 'Я устаза' }).click(); // every tab has a person of its own
    await tab.getByText('записи ждут').waitFor();
    await tab.evaluate(() => (location.hash = '#/schedule'));
    const lesson = tab.locator('.event', { hasText: 'Амина' }).last();
    await lesson.click();
    await tab.getByRole('button', { name: 'Отменить урок' }).click();
    await tab.locator('.event.cancelled', { hasText: 'Амина' }).waitFor();

    await page.link('Войти на урок').click();
    await page.toast('В настоящем кабинете здесь откроется видеоурок');
    assert.equal(page.context().pages().length, 2, 'nothing is opened for invented people');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.locator('.lesson').waitFor();
    await page.locator('.lesson').getByRole('button', { name: 'Перенести или пропустить' }).click();
    await page.dialog.getByRole('button', { name: 'Предупредить устазу' }).click();
    await page.getByText('Вы предупредили, что не придёте').waitFor(); // the lesson she sees is one the other tab knows
    await page.done();
  });

  it('minutes in the diary and a break stay after a reload, and the other side sees them', async () => {
    const page = await visitor(browser, url, { size: 'phone' });
    await page.button('Я ученица').click();
    await page.button('10 минут').click();
    const today = page.locator('.card', { hasText: 'Чтение сегодня' }).locator('.big', { hasText: /^10 / });
    await today.waitFor();
    await page.reload();
    await today.waitFor();
    await be(page, 'Устаза');
    await page.getByText('записи ждут').waitFor();
    await page.go('schedule');
    await page.button('Каникулы', true).click();
    await page.button('Объявить каникулы').click();
    await page.toast('Каникулы объявлены');
    await be(page, 'Ученица');
    await page.locator('.news', { hasText: 'каникулы, уроков не будет' }).waitFor();
    await page.done();
  });

  it('opens anew when its copy in the browser is damaged', async () => {
    const page = await visitor(browser, url);
    await page.button('Я ученица').click();
    await page.button('10 минут').click();
    await page.locator('.card', { hasText: 'Чтение сегодня' }).locator('.big', { hasText: /^10 / }).waitFor(); // prettier-ignore
    for (const from of [0, 4096]) {
      await page.evaluate(async (from) => {
        const db = await new Promise((done) => (indexedDB.open('academy-demo').onsuccess = (e) => done(e.target.result)));
        const box = () => db.transaction('box', 'readwrite').objectStore('box');
        const kept = await new Promise((done) => (box().get('db').onsuccess = (e) => done(e.target.result)));
        kept.bytes.fill(7, from);
        await new Promise((done) => (box().put(kept, 'db').onsuccess = done));
        db.close();
      }, from);
      await page.reload();
      await page.button('Я ученица').click();
      await page.locator('.card', { hasText: 'Чтение сегодня' }).locator('.big', { hasText: /^0 / }).waitFor(); // prettier-ignore
    }
    await page.done(/SQLITE|sqlite3/);
  });

  it('the invented people speak the language of the visitor while nothing has been changed', async () => {
    const page = await visitor(browser, url);
    await page.getByRole('button', { name: /қазақша/ }).click();
    await page.button('Мен шәкіртпін').click();
    await page.getByRole('heading', { name: 'Ассаламу алейкум, Әмина' }).waitFor();
    await page.done();
  });

  it('works in Kazakh, on an old phone, and where the browser stores nothing', async () => {
    const page = await visitor(browser, url, { lang: 'kk', size: 'tiny' });
    await page.done();
    const ctx = await browser.newContext({ viewport: { width: 320, height: 640 } });
    await ctx.addInitScript(() => {
      delete Map.groupBy;
      delete Object.groupBy;
      delete HTMLElement.prototype.showPopover;
      indexedDB.open = () => {
        throw new Error('not allowed here');
      };
      Object.defineProperty(navigator, 'locks', { value: undefined });
      for (const name of ['localStorage', 'sessionStorage'])
        Object.defineProperty(window, name, {
          get() {
            throw new DOMException('blocked', 'SecurityError');
          },
        });
    });
    const old = await ctx.newPage();
    const errors = [];
    old.on('pageerror', (e) => errors.push(e.message));
    await old.goto(url);
    await old.getByRole('button', { name: /қазақша/ }).click();
    await old.getByRole('button', { name: 'Мен ұстазбын' }).click();
    await old.locator('.app').waitFor();
    for (const path of ['tasks', 'tasks/open', 'students', 'schedule']) {
      await old.evaluate((h) => (location.hash = '#/' + h), path);
      await old.locator(`.nav-main a[aria-current][href="#/${path.split('/')[0]}"]`).waitFor();
      assert.ok((await old.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, path);
    }
    await old.getByRole('button', { name: 'Мәдина' }).first().waitFor();
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
