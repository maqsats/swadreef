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
    ? ['today', 'homework', ...s.assignments.map((a) => 'homework/' + a.id), 'reading', 'reading/surahs', 'progress', 'certificate/d1', 'summary', 'materials', 'profile', 'practice/trainer', 'practice'] // prettier-ignore
    : ['today', 'schedule', 'students', 'students/s1', 'students/s6', 'students/groups', 'students/new', 'tasks', 'tasks/open', 'review/' + s.queue[0].id, 'materials', 'report', 'certificate/d1', 'summary/s1', 'profile']; // prettier-ignore
};

/* what a screen asks for after it has opened */
const WAIT = { practice: '.viewer canvas', 'students/s1': '.month', report: 'tbody', 'certificate/d1': '.paper', 'summary/s1': '.paper' };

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
          if (WAIT[path]) await page.locator(WAIT[path]).first().waitFor();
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
    const hers = await visitor(browser, ru.url, { login: TEACHER, size: 'phone' });
    /* one press on the page opens each of these; axe looks, the button at the end can be reached, Escape closes */
    const student = await visitor(browser, ru.url, { login: STUDENT, size: 'phone' });
    for (const [path, open, page = hers] of [
      ['today', (p) => p.locator('.slot-main').first()],
      ['today', (p) => p.button('Написать объявление')],
      ['today', (p) => p.button('Убрать объявление')],
      ['schedule', (p) => p.button('Урок', true)],
      ['schedule', (p) => p.button('Каникулы', true)],
      ['students/s1', (p) => p.button('Задать')],
      ['students/s1', (p) => p.button('WhatsApp')],
      ['students/s1', (p) => p.button('Добавить суру')],
      ['students/s1', (p) => p.locator('[data-surah="67"] .surah-main')],
      ['students/s1', (p) => p.button('Выдать сертификат')],
      ['students/s1', (p) => p.button(/^Отозвать сертификат/)],
      ['students/s1', (p) => p.button('Изменить')],
      ['students/s1', (p) => p.button('Записать оплату')],
      ['students/s1', (p) => p.button('Забыла пароль')],
      ['students/s1', (p) => p.button('Перенести в архив')],
      ['students/groups', (p) => p.button('Новая группа')],
      ['tasks/open', (p) => p.button(/^Изменить срок/).first()],
      ['materials', (p) => p.button('Добавить')],
      ['profile', (p) => p.button('Добавить устазу')],
      ['today', (p) => p.locator('.lesson').getByRole('button', { name: 'Перенести или пропустить' }), student],
      ['reading', (p) => p.button('Записать подробно'), student],
      ['reading/surahs', (p) => p.button('Добавить'), student],
      ['reading/surahs', (p) => p.locator('[data-surah="67"] button'), student],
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
    await Promise.all([door.done(), hers.done(), student.done()]);
  });

  it('on the smallest phone a button never lies on a long name', async () => {
    const app = await startAcademy();
    app.db.run("UPDATE users SET name = 'Ада Константинова' WHERE id = 's1'");
    const page = await visitor(browser, app.url, { login: TEACHER, size: 'tiny' });
    await page.locator('.slot', { hasText: 'Константинова' }).first().waitFor();
    const covered = await page.evaluate(() =>
      [...document.querySelectorAll('.slot')].flatMap((slot) => {
        const words = [...slot.querySelectorAll('.slot-main b, .slot-main small')].map((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return [el.innerText, range.getBoundingClientRect()];
        });
        const buttons = [...slot.querySelectorAll('.btn')].map((el) => el.getBoundingClientRect());
        return words.filter(([, a]) => buttons.some((b) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom));
      }),
    );
    assert.deepEqual(covered.map(([words]) => words), []); // prettier-ignore
    await page.done();
    app.close();
  });

  it('a student far away sees the lesson on her own clock too', async () => {
    const page = await visitor(browser, ru.url, { login: STUDENT, zone: 'Asia/Tokyo' });
    await page.getByText('Сегодня, 12:00').waitFor();
    await page.getByText('Время Астаны. У вас будет 16:00').waitFor();
    await page.done();
  });
});
