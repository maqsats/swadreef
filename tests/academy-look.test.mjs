// Every screen of both roles at four sizes and in both languages: no errors, nothing wider than the screen, nothing for axe to say.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { axe, cleanUp, launch, SIZES, startAcademy, STUDENT, TEACHER, visitor } from './academy-kit.mjs';

let browser;
let ru;
let kk;
before(async () => ([browser, ru, kk] = await Promise.all([launch(), startAcademy(), startAcademy({ lang: 'kk' })])));
after(() => cleanUp(browser));

const screens = async (page, role) => {
  const s = await page.state();
  return role === 'student'
    ? ['today', 'homework', ...s.assignments.map((a) => 'homework/' + a.id), 'progress', 'materials', 'profile', 'practice']
    : ['today', 'schedule', 'students', 'students/s1', 'students/s6', 'students/groups', 'students/new', 'tasks', 'tasks/open', 'review/' + s.queue[0].id, 'materials', 'profile']; // prettier-ignore
};

describe('how it looks', { concurrency: 4, timeout: 90000 }, () => {
  for (const lang of ['ru', 'kk'])
    for (const [role, login] of [
      ['student', STUDENT],
      ['teacher', TEACHER],
    ])
      it(`${role}, ${lang}: every screen at every size`, async () => {
        const app = lang === 'ru' ? ru : kk;
        const page = await visitor(browser, app.url, { login, lang, size: 'phone' });
        const problems = [];
        for (const path of await screens(page, role)) {
          await page.go(path);
          if (path === 'practice') await page.locator('.viewer canvas').first().waitFor();
          for (const [size, viewport] of Object.entries(SIZES)) {
            await page.setViewportSize(viewport);
            const over = await page.sideways();
            if (over > 0) problems.push(`${path} ${size}: ${over}px too wide`);
            if (size === 'phone' || size === 'desktop') problems.push(...(await axe(page)).map((x) => `${path} ${size}: ${x}`));
          }
          const twice = await page.evaluate(() => {
            const all = [...document.querySelectorAll('[id]')].map((x) => x.id);
            return all.filter((x, i) => all.indexOf(x) !== i);
          });
          if (twice.length) problems.push(`${path}: ids used twice: ${twice}`);
        }
        assert.deepEqual(problems, []);
        await page.done();
      });

  it('the door and the windows', async () => {
    const door = await visitor(browser, ru.url, { size: 'phone' });
    assert.deepEqual(await axe(door), []);
    await door.setViewportSize(SIZES.tiny);
    assert.ok((await door.sideways()) <= 0);
    const page = await visitor(browser, ru.url, { login: TEACHER, size: 'phone' });
    /* one press on the page opens each of these; axe looks, the button at the end can be reached, Escape closes */
    for (const [path, open] of [
      ['today', (p) => p.locator('.slot-main').first()],
      ['schedule', (p) => p.button('Урок', true)],
      ['students/s1', (p) => p.button('Задать')],
      ['students/s1', (p) => p.button('Изменить')],
      ['students/s1', (p) => p.button('Записать оплату')],
      ['students/s1', (p) => p.button('Забыла пароль')],
      ['students/s1', (p) => p.button('Перенести в архив')],
      ['students/groups', (p) => p.button('Новая группа')],
      ['tasks/open', (p) => p.button(/^Изменить срок/).first()],
      ['materials', (p) => p.button('Добавить')],
      ['profile', (p) => p.button('Добавить устазу')],
    ]) {
      await page.go(path);
      const button = open(page);
      await button.click();
      await page.dialog.waitFor();
      assert.equal(await page.dialog.count(), 1, `${path}: one window at a time`);
      assert.deepEqual(await axe(page), [], path);
      await page.dialog.getByRole('button').last().scrollIntoViewIfNeeded();
      const box = await page.dialog.getByRole('button').last().boundingBox();
      assert.ok(box.y + box.height <= SIZES.phone.height && box.x >= 0, `${path}: the last button is on the screen`);
      await page.keyboard.press('Escape');
      await page.dialog.waitFor({ state: 'detached' });
      assert.ok(await button.evaluate((el) => el === document.activeElement), `${path}: focus goes back to the button`);
    }
    await Promise.all([door.done(), page.done()]);
  });

  it('a student far away sees the lesson on her own clock too', async () => {
    const page = await visitor(browser, ru.url, { login: STUDENT, zone: 'Asia/Tokyo' });
    await page.getByText('Сегодня, 12:00').waitFor();
    await page.getByText('Время Астаны. У вас будет 16:00').waitFor();
    await page.done();
  });
});
