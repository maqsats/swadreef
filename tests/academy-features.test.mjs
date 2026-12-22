// What happens between lessons and around them, in the real app: the diary, surahs by heart, the letter trainer,
// asking for another time, announcements, the phone's calendar, the month's report, certificates and pages for printing.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { cleanUp, HOUR, launch, startAcademy, STUDENT, TEACHER, visitor } from './academy-kit.mjs';

const MADINA = '77010000003';
let browser;
before(async () => (browser = await launch()));
after(() => cleanUp(browser));

const begin = async () => {
  const app = await startAcademy();
  const people = [];
  const enter = async (login, hash = '', more = {}) => {
    const page = await visitor(browser, app.url, { login, hash, ...more });
    people.push(page);
    return page;
  };
  return {
    app,
    student: (hash, more) => enter(STUDENT, hash, { size: 'phone', ...more }),
    teacher: (hash, more) => enter(TEACHER, hash, more),
    enter,
    /* 400: a form with a mistake in it. DISCONNECTED: a test that takes the network away */
    end: async () => {
      await Promise.all(people.map((p) => p.done(/ status of 400 |ERR_INTERNET_DISCONNECTED/)));
      assert.deepEqual(app.errors, []);
      app.close();
    },
  };
};
const text = (page, selector) => page.locator(selector).innerText();
const download = async (page, press) => {
  const [file] = await Promise.all([page.waitForEvent('download'), press()]);
  return { name: file.suggestedFilename(), text: await readFile(await file.path(), 'utf8') };
};

describe('between lessons', { concurrency: 3, timeout: 60000 }, () => {
  it('the diary: minutes, the stopwatch, a forgotten day, the goal; the teacher sees it', async () => {
    const { app, student, teacher, end } = await begin();
    const page = await student('#/today');
    await page.getByText('Чтение сегодня').waitFor();
    await page.button('10 минут').click();
    await page.getByText('Прочитано 10 из 15 минут').or(page.getByLabel('Прочитано 10 из 15 минут')).waitFor();
    await page.getByText('11 дней подряд').waitFor();

    await page.link('Дневник').click();
    await page.button('+5 мин').click();
    await page.toast('Цель на день выполнена');
    await page.button('+5 мин').click();
    await page.toast('Записано. Всего за день: 20 минут.');
    await page.button('Начать чтение').click();
    await page.getByRole('timer').waitFor();
    /* the stopwatch goes on while the page is closed */
    app.later(12 * 60e3);
    await page.reload();
    await page.getByRole('timer', { name: 'Идёт чтение' }).getByText(/^12:0\d$/).waitFor(); // prettier-ignore
    await page.button('Закончить').click();
    await page.getByLabel('Прочитано 32 из 15 минут').waitFor();
    await page.button('Начать чтение').waitFor();
    /* her other device has not heard of it: what both add is added */
    const other = await student('#/reading');
    await page.button('+5 мин').click();
    await page.getByLabel('Прочитано 37 из 15 минут').waitFor();
    await other.button('+5 мин').click();
    await other.getByLabel('Прочитано 42 из 15 минут').waitFor();
    await page.look();
    await page.getByLabel('Прочитано 42 из 15 минут').waitFor();

    /* without a network the time stops where she stopped it, and is sent later */
    await page.button('Начать чтение').click();
    app.later(3 * 60e3);
    await page.reload();
    await page.getByRole('timer').waitFor();
    await page.context().setOffline(true);
    await page.button('Закончить').click();
    await page.toast('Нет связи');
    app.later(60 * 60e3);
    await page.context().setOffline(false);
    await page.reload();
    await page.getByRole('timer').getByText(/^3:0\d$/).waitFor(); // prettier-ignore
    await page.button('Записать', true).click();
    await page.getByLabel('Прочитано 45 из 15 минут').waitFor();

    /* with a keyboard: the next press after the start stops it, and nothing is thrown away without a question */
    await page.button('Начать чтение').press('Enter');
    await page.waitForFunction(() => document.activeElement?.innerText.includes('Закончить'));
    app.later(2 * 60e3);
    await page.reload();
    await page.getByRole('timer').waitFor();
    await page.button('Не записывать').click();
    await page.dialog.getByRole('button', { name: 'Не записывать' }).click();
    await page.button('Начать чтение').waitFor();
    await page.getByLabel('Прочитано 45 из 15 минут').waitFor();

    /* forgotten for a night: she is asked for the minutes instead of being given eight hours */
    await page.button('Начать чтение').click();
    app.later(5 * HOUR);
    await page.reload();
    await page.button('Закончить').click();
    await page.dialog.getByText('похоже, его забыли остановить').waitFor();
    assert.equal(await page.dialog.getByLabel('Сколько минут читали').inputValue(), '45');
    for (const typed of ['900', '20-30']) {
      await page.dialog.getByLabel('Сколько минут читали').fill(typed);
      await page.button('Сохранить').click();
      await page.dialog.getByText('От 0 до 720 минут.').waitFor();
    }
    await page.dialog.getByLabel('Сколько минут читали').fill('50');
    await page.dialog.getByLabel('Что читали').fill('Аль-Мульк, аяты 1-10');
    await page.button('Сохранить').click();
    await page.toast('Записано в дневник');
    await page.getByLabel('Прочитано 50 из 15 минут').waitFor();
    await page.locator('.history', { hasText: 'Аль-Мульк, аяты 1-10' }).waitFor();

    /* only the last seven days can be written down later */
    assert.equal(await page.locator('button.cell').count(), 7);
    await page.getByRole('button', { name: /^Воскресенье, 8 марта|^воскресенье, 8 марта/ }).click();
    await page.dialog.getByLabel('Сколько минут читали').fill('0');
    await page.button('Сохранить').click();
    await page.locator('.streak .big').getByText('3', { exact: true }).waitFor();
    await page.getByRole('button', { name: '30 мин', exact: true }).click();
    await page.getByLabel('Прочитано 50 из 30 минут').waitFor();

    const hers = await teacher('#/students/s1');
    await hers.getByText('цель 30 в день').waitFor();
    await hers.getByText('11 марта: Аль-Мульк, аяты 1-10').waitFor();
    assert.equal(await hers.locator('button.cell').count(), 0, 'the teacher only looks');
    await end();
  });

  it('surahs: found by any name, repeated, accepted by the teacher', async () => {
    const { student, teacher, end } = await begin();
    const page = await student('#/today');
    await page.link(/Повторить наизусть/).click();
    await page.locator('[data-due]').first().waitFor();
    assert.equal(await page.locator('[data-due]').count(), 2);
    await page.locator('[data-due="112"]').getByRole('button', { name: 'Без ошибок' }).click();
    await page.toast('повторите позже');
    await page.locator('[data-due="114"]').getByRole('button', { name: 'Были ошибки' }).click();
    await page.toast('повторите завтра');
    await page.getByRole('heading', { name: 'Повторить сегодня' }).waitFor({ state: 'detached' });
    await page.locator('[data-surah="114"]', { hasText: 'повторить завтра' }).waitFor();

    await page.button('Добавить').click();
    const names = page.dialog.locator('.surah-pick button');
    assert.equal(await names.count(), 114);
    for (const [words, n] of [['36', 1], ['036', 1], ['сура 36', 1], ['٣٦', 1], ['ясин', 1], ['Йа син', 1], ['الكوثر', 1], ['الاخلاص', 1], ['каусар', 1], ['мулк', 1], ['ыыы', 0]]) {
      await page.dialog.getByLabel('Найти суру').fill(words);
      assert.equal(await names.count(), n, words);
    } // prettier-ignore
    await page.dialog.getByText('Такой суры нет').waitFor();
    await page.dialog.getByLabel('Найти суру').fill('фатиха');
    assert.ok(await names.first().isDisabled(), 'one that is on the list is not added twice');
    await page.dialog.getByLabel('Найти суру').fill('36');
    await names.first().click();
    const ayahs = page.dialog.getByLabel('Сколько аятов знаете с начала суры');
    await ayahs.fill('90');
    await page.dialog.getByRole('button', { name: 'Добавить' }).click();
    await page.dialog.getByText('От 1 до 83.').waitFor();
    await page.button('Вся сура').click();
    assert.equal(await ayahs.inputValue(), '83');
    await ayahs.fill('12');
    await page.dialog.getByRole('button', { name: 'Добавить' }).click();
    await page.toast('Сура добавлена');
    await page.locator('[data-surah="36"]', { hasText: '12 из 83 аятов' }).waitFor();

    const hers = await teacher('#/students/s1');
    await hers.button('Принять: Ан-Нас, 6 аятов').click();
    await hers.toast('Принято');
    /* a part of a surah: the window says how much she knows and how much is accepted */
    await hers.locator('[data-surah="36"] .surah-main').click();
    await hers.dialog.getByText('Ученица знает: 12 аятов. Вы ещё не принимали.').waitFor();
    await hers.dialog.getByLabel('Сколько аятов приняли с начала суры').fill('5');
    await hers.dialog.getByRole('button', { name: 'Принять' }).click();
    await hers.toast('Принято');
    await hers.locator('[data-surah="36"]').getByText('12 из 83 аятов, принято 5').waitFor();
    await hers.button('Добавить суру').click();
    await hers.dialog.getByLabel('Найти суру').fill('111');
    await hers.dialog.locator('.surah-pick button').first().click();
    await hers.dialog.getByRole('button', { name: 'Добавить' }).click();
    await hers.toast('Сура добавлена и принята');
    await page.look();
    await page.locator('[data-surah="114"] .tag.here').waitFor();
    await page.locator('[data-surah="111"] .tag.here').waitFor();
    /* one with the teacher's mark is not taken away by a single press */
    await page.locator('[data-surah="36"] button').click();
    await page.button('Убрать из списка').click();
    await page.dialog.getByText('Отметка устазы тоже пропадёт').waitFor();
    assert.equal(await page.dialog.count(), 1);
    await page.dialog.getByRole('button', { name: 'Убрать', exact: true }).click();
    await page.toast('Сура убрана');
    await page.locator('[data-surah="36"]').waitFor({ state: 'detached' });
    await end();
  });

  it('the letter trainer: ten questions, mistakes lead to the model, answers are kept', async () => {
    const { student, teacher, end } = await begin();
    const page = await student('#/practice');
    await page.locator('.viewer canvas').first().waitFor();
    await page.button('Тренажёр').click();
    await page.button('Начать').click();
    const wrong = [];
    for (let i = 0; i < 10; i++) {
      await page.getByText(`Вопрос ${i + 1} из 10`).waitFor();
      const quiz = page.locator('.quiz');
      const right = await quiz.getAttribute('data-letter');
      const all = await quiz.locator('.answer').evaluateAll((list) => list.map((x) => [x.dataset.answer, x.innerText.trim()]));
      assert.equal(all.length, 4);
      assert.equal(new Set(all.map(([, words]) => words)).size, 4, 'no two answers say the same: ' + all);
      const pick = i < 2 ? all.find(([id]) => id !== right)[0] : right;
      if (i < 2) wrong.push(right);
      await quiz.locator(`[data-answer=${pick}]`).click();
      await quiz.getByText(i < 2 ? 'Не совсем.' : 'Верно!').waitFor();
      const next = quiz.getByRole('button', { name: i === 9 ? 'Итог' : 'Дальше' });
      assert.ok(await next.evaluate((el) => el === document.activeElement), 'the keyboard goes on from the next button');
      /* a second press changes nothing */
      await quiz.locator('.answer').first().click({ force: true });
      await next.press('Enter');
      if (i < 9) await page.waitForFunction((n) => document.activeElement?.id === 'q-h' && document.querySelector('.quiz .hint').innerText.includes(n), `${i + 2} из`); // prettier-ignore
    }
    await page.getByText('8 из 10 верно').waitFor();
    assert.ok((await page.locator('.lesson').boundingBox()).y >= 0, 'the result is on the screen');
    const levels = (ids) => fetch('api/state').then((r) => r.json()).then((s) => ids.every((id) => s.letters[id] === 0)); // prettier-ignore
    await page.waitForFunction(levels, wrong);
    /* the model opens on the letter she has pressed, whatever it showed before, and the result is there when she comes back */
    for (const id of wrong) {
      const link = page.locator(`.lesson a[href="#/practice/${id}"]`);
      const glyph = await link.locator('[lang=ar]').innerText();
      await link.click();
      await page.getByRole('heading', { name: 'Откуда выходит каждая буква' }).waitFor();
      const key = page.locator('.mx-key[aria-pressed=true]:visible');
      await key.waitFor();
      assert.ok((await key.innerText()).includes(glyph), `${glyph} is one of ${await key.innerText()}`);
      await page.locator('.mx-key:visible, .chip').last().click(); // she looks around
      await page.goBack();
    }
    await page.go('practice/waw');
    await page.locator('[data-lip="1"][aria-pressed=true]:visible').waitFor();

    /* a page closed in the middle of a round loses nothing: what could not be sent goes when she comes again */
    await page.go('practice/trainer');
    await page.button('Ещё раунд').click();
    const id = await page.locator('.quiz').getAttribute('data-letter');
    const was = (await page.state()).letters[id];
    await page.route('**/api/trainer', (r) => r.abort('internetdisconnected'));
    await page.locator(`[data-answer=${id}]`).click();
    await page.reload();
    await page.unroute('**/api/trainer');
    await page.reload();
    await page.waitForFunction(async ([id, was]) => (await (await fetch('api/state')).json()).letters[id] !== was || was === 3, [id, was]);

    const hers = await teacher('#/students/s1');
    await hers.getByText('Буквы в тренажёре').click();
    assert.equal(await hers.locator('.letters .letter').count(), 29);
    await end();
  });
});

describe('around lessons', { concurrency: 3, timeout: 60000 }, () => {
  it('another time: asked for, refused, asked again, accepted with one press', async () => {
    const { app, enter, teacher, end } = await begin();
    const page = await enter(MADINA, '#/today', { size: 'phone' });
    /* the next lesson is tomorrow; the invented request is about the one after it */
    await page.getByText('Завтра, 11:00').waitFor();
    const away = page.locator('.lesson').getByRole('button', { name: 'Перенести или пропустить' });
    /* the teacher changes the lesson while she is writing */
    const hers = await teacher('#/today');
    const { id } = (await page.state()).lessons.find((l) => l.status === 'planned');
    await away.click();
    const patch = (body) => hers.request.patch(`${app.url}api/lessons/${id}`, { headers: { 'x-academy': '1' }, data: body });
    await patch({ starts_at: Date.UTC(2026, 2, 12, 7) });
    await page.look();
    await page.toast('Устаза только что изменила этот урок');
    await page.dialog.waitFor({ state: 'detached' });
    await patch({ starts_at: Date.UTC(2026, 2, 12, 6) });
    await page.look();
    await page.getByText('Завтра, 11:00').waitFor();
    /* a lesson further ahead */
    const later = page.locator('.later', { hasText: '19 марта, 11:00' });
    await later.getByRole('button', { name: /^Перенести или пропустить/ }).click();
    await page.button('Предупредить устазу').click();
    await page.toast('Устаза увидит');
    await later.getByText('Вы предупредили').waitFor();
    await later.getByRole('button', { name: /^Изменить/ }).click();
    await page.button('Всё-таки приду').click();
    await later.getByRole('button', { name: /^Перенести или пропустить/ }).waitFor();

    await away.click();
    await page.dialog.getByText('До урока больше 24 часов').waitFor();
    await page.button('Предложить другое время').click();
    assert.equal(await page.dialog.getByLabel('Время', { exact: true }).inputValue(), '11:00');
    await page.dialog.getByLabel('День').fill('2026-03-10');
    await page.button('Попросить перенести').click();
    await page.dialog.getByText('Предложите разное время').waitFor();
    await page.dialog.getByLabel('День').fill('2026-03-13');
    await page.button('Ещё вариант').click();
    await page.dialog.getByLabel('Время', { exact: true }).last().fill('15:30');
    await page.dialog.getByLabel('Что случилось').fill('Врач');
    await page.button('Попросить перенести').click();
    await page.toast('увидит вашу просьбу');
    await page.getByText('Вы предложили: пятница, 11:00; суббота, 15:30.').waitFor();

    await hers.look();
    const ask = hers.locator('.ask', { hasText: 'завтра, 11:00' });
    await ask.getByText('Врач').waitFor();
    /* the group has its lesson on Saturday at 15:00 */
    await ask.getByRole('button', { name: 'Суббота, 15:30 (занято: Группа выходного дня, 15:00)' }).waitFor();
    await ask.getByRole('button', { name: 'Не подходит' }).click();
    await hers.toast('время не подошло');
    await ask.waitFor({ state: 'detached' });
    await page.look();
    await page.getByText('Устаза не сможет в предложенное время.').waitFor();

    await page.button('Предложить другое время').click();
    assert.equal(await page.dialog.getByLabel('Что случилось').inputValue(), 'Врач');
    await page.dialog.getByRole('button', { name: 'Предложить другое время' }).click();
    await page.dialog.getByLabel('День').fill('2026-03-14');
    await page.dialog.getByLabel('Время', { exact: true }).fill('10:00');
    await page.dialog.getByRole('button', { name: 'Сохранить' }).click();
    await page.toast('увидит вашу просьбу');
    await hers.look();
    await ask.getByRole('button', { name: 'Суббота, 10:00' }).click();
    await hers.toast('Урок перенесён: 14 марта, 10:00');
    await page.look();
    await page.getByText('Суббота, 10:00').waitFor();
    await page.getByText('Урок перенесён на это время').waitFor();

    /* the same from the lesson's window */
    await hers.locator('.ask .slot-main').click();
    await hers.dialog.getByRole('button', { name: /^Понедельник, 11:00/ }).click();
    await hers.toast('Урок перенесён: 16 марта, 11:00');
    await hers.dialog.waitFor({ state: 'detached' });
    await hers.getByRole('heading', { name: 'Просят перенести урок' }).waitFor({ state: 'detached' });
    await end();
  });

  it('announcements: for everybody or one group, read, counted, removed', async () => {
    const { student, teacher, end } = await begin();
    const hers = await teacher('#/today');
    const page = await student('#/today');
    await page.locator('.news').getByText('открытый урок').waitFor();
    assert.match(await text(page, '.nav-main a[href="#/today"] .count'), /^новых:\s1$/);
    await page.button('Понятно').click();
    await page.locator('.news').waitFor({ state: 'detached' });
    await page.getByText('Объявления').click();
    await page.locator('details[open]').getByText('открытый урок').waitFor();

    await hers.button('Написать объявление').click();
    await hers.button('Опубликовать').click();
    await hers.dialog.getByText('Напишите, что сказать.').waitFor();
    const words = hers.dialog.getByLabel('Что сказать');
    await words.fill('а'.repeat(1001));
    await hers.dialog.getByText('1001 из 1000 знаков').waitFor();
    await hers.button('Опубликовать').click();
    await hers.dialog.getByText('Слишком длинно: можно до 1000 знаков.').waitFor();
    const address = 'https://meet.example.com/' + 'x'.repeat(120);
    await words.fill(`В воскресенье уроков нет.\nЧитаем дома: ${address}.`);
    await hers.dialog.getByLabel('Кому').selectOption({ label: 'Группа выходного дня' });
    await hers.button('Опубликовать').click();
    await hers.toast('Объявление на первом экране');
    await hers.getByText('Прочитали 0 из 3.').waitFor();
    await hers.getByText('Прочитали 2 из 6.').waitFor();
    assert.equal(await hers.link(address).getAttribute('href'), address, 'the full stop after it is not a part of it');
    assert.equal(await hers.sideways(), 0);
    await page.look();
    assert.equal(await page.getByText('В воскресенье уроков нет').count(), 0, 'it is not for her');

    await hers.locator('.news-old', { hasText: 'открытый урок' }).getByRole('button', { name: 'Убрать объявление' }).click();
    await hers.dialog.getByRole('button', { name: 'Убрать' }).click();
    await hers.toast('Объявление убрано');
    await page.look();
    await page.getByText('Объявления').waitFor({ state: 'detached' });
    await end();
  });

  it('a break: lessons cancelled together, told about, and brought back', async () => {
    const { student, teacher, end } = await begin();
    const hers = await teacher('#/schedule');
    const page = await student('#/today');
    await hers.button('Каникулы', true).click();
    await hers.dialog.getByLabel('Первый день').fill('2026-03-11');
    await hers.dialog.getByLabel('Последний день').fill('2026-03-10');
    await hers.button('Объявить каникулы').click();
    await hers.dialog.getByText('Конец не раньше начала').waitFor();
    await hers.dialog.getByLabel('Последний день').fill('2026-03-15');
    assert.match(await hers.dialog.getByLabel('Объявление ученицам').inputValue(), /^С 11\sмарта по 15\sмарта каникулы/);
    const planned = await hers.locator('.event.planned').count();
    await hers.dialog.getByText(`Отменится уроков: ${planned}.`).waitFor();
    await hers.button('Объявить каникулы').click();
    await hers.toast(`Отменено уроков: ${planned}`);
    assert.equal(await hers.locator('.event.cancelled', { hasText: 'каникулы' }).count(), planned);
    await page.look();
    await page.locator('.news', { hasText: 'С 11 марта по 15 марта каникулы' }).waitFor();
    await page.locator('.lesson').getByText(/Каникулы по 15\sмарта/).waitFor(); // prettier-ignore
    await page.getByText('18 марта, 12:00').first().waitFor();

    await hers.button('Каникулы', true).click();
    await hers.dialog.getByRole('button', { name: 'Отменить' }).click();
    await hers.toast(`Вернулось уроков: ${planned}`);
    await page.look();
    await page.getByText('Сегодня, 12:00').waitFor();
    assert.equal(await page.locator('.news').count(), 1, 'the older announcement stays');
    await end();
  });

  it('the calendar of the phone: a file, and an address that keeps itself up to date', async () => {
    const { app, student, end } = await begin();
    const page = await student('#/profile', { acceptDownloads: true });
    const file = await download(page, () => page.button('Скачать файл с уроками').click());
    assert.equal(file.name, 'swadreef.ics');
    assert.match(file.text, /^BEGIN:VCALENDAR\r\n[\s\S]+DTSTART:20260311T070000Z[\s\S]+END:VCALENDAR\r\n$/);
    await page.button('Подключить календарь').click();
    const url = await page.getByLabel('Ссылка календаря').inputValue();
    assert.ok(url.startsWith(app.url + 'api/calendar/') && url.endsWith('?lang=ru'), url);
    assert.equal(await page.link('Добавить на iPhone или Mac').getAttribute('href'), url.replace('http:', 'webcal:'));
    /* the calendar has no sign-in, only the address */
    const answer = await fetch(url);
    assert.equal(answer.status, 200);
    assert.match(answer.headers.get('content-type'), /^text\/calendar/);
    assert.match(await answer.text(), /DTSTART:20260311T070000Z/);
    await page.button('Отключить ссылку').click();
    await page.dialog.getByRole('button', { name: 'Отключить' }).click();
    await page.toast('Ссылка отключена');
    assert.equal((await fetch(url)).status, 404);
    await end();
  });

  it("the month's report: numbers, months, a table for Excel; the whole academy for the head teacher", async () => {
    const { app, teacher, end } = await begin();
    app.db.run("UPDATE users SET name = '=SUM(A1)' WHERE id = 's4'");
    const page = await teacher('#/report', { acceptDownloads: true });
    await page.getByText('Март 2026', { exact: true }).waitFor();
    const row = page.locator('tbody tr', { hasText: 'Сабина' });
    await row.waitFor();
    assert.equal(await page.locator('.bars').first().locator('li').count(), 6);
    assert.ok(await page.button('Следующий месяц').isDisabled());
    const file = await download(page, () => page.button('Таблица Excel').click());
    assert.equal(file.name, 'swadreef-2026-03-Сафия.csv');
    /* while another month is on its way there is nothing to save under its name */
    let go;
    const gate = new Promise((done) => (go = done));
    await page.route('**/api/report?month=2026-02*', async (r) => (await gate, r.continue()));
    assert.ok(file.text.startsWith('\ufeff"Ученица";"Была";"Пропуск"'), file.text.slice(0, 60));
    assert.ok(file.text.includes(`"'=SUM(A1)";`), 'a name is never a formula');
    assert.equal(file.text.trim().split('\r\n').length, 7);
    const march = await text(page, 'tbody');
    await page.button('Прошлый месяц').click();
    await page.getByText('Февраль 2026', { exact: true }).waitFor();
    await page.locator('.report.old').waitFor();
    assert.ok(await page.button('Таблица Excel').isDisabled());
    go();
    await page.locator('.report:not(.old)').waitFor();
    assert.equal((await download(page, () => page.button('Таблица Excel').click())).name, 'swadreef-2026-02-Сафия.csv');
    assert.notEqual(await text(page, 'tbody'), march);
    await row.getByRole('link').click();
    await page.getByRole('heading', { name: 'Сабина', level: 1 }).waitFor();
    await end();
  });

  it('a certificate and the page about a month: given, opened by the student, printed on one sheet', async () => {
    const { student, teacher, end } = await begin();
    const hers = await teacher('#/students/s1');
    await hers.button('Выдать сертификат').click();
    await hers.button('Выдать', true).click();
    await hers.dialog.getByText('Напишите название.').waitFor();
    await hers.button('Чтение по мусхафу').click();
    await hers.dialog.getByLabel('Несколько слов').fill('Читает сама и не торопится.');
    await hers.button('Выдать', true).click();
    await hers.toast('Сертификат выдан');

    const page = await student('#/progress');
    await page.link('Чтение по мусхафу').click();
    const paper = page.locator('.certificate');
    for (const words of ['Амина', 'Чтение по мусхафу', 'Читает сама и не торопится.', '11 марта 2026 года', 'Сафия'])
      await paper.getByText(words, { exact: true }).waitFor();
    const sheets = async (p) => (await p.pdf({ preferCSSPageSize: true })).toString('latin1').match(/\/Type \/Page\b/g).length;
    assert.equal(await sheets(page), 1);
    await page.go('summary');
    await page.locator('.summary').getByText('Паспорт чтения: 31%').waitFor();
    assert.equal(await sheets(page), 1);
    await page.button('Февраль').click();
    await page.locator('.summary').getByText('Февраль 2026').waitFor();

    await hers.link('Отчёт за месяц для печати').click();
    await hers.getByLabel('Несколько слов от вас').fill('Очень старается.');
    await hers.locator('.summary', { hasText: 'Очень старается.' }).waitFor();
    await hers.emulateMedia({ media: 'print' });
    assert.ok(!(await hers.locator('.top').isVisible()) && !(await hers.getByLabel('Несколько слов от вас').isVisible()));
    await hers.emulateMedia({ media: null });

    await hers.link('Амина').click();
    await hers.button('Отозвать сертификат: Чтение по мусхафу').click();
    await hers.button('Отозвать', true).click();
    await hers.toast('Сертификат отозван');
    await page.go('progress');
    await page.look();
    await page.link('Чтение по мусхафу').waitFor({ state: 'detached' });
    await end();
  });

  it('a message to a student has its words ready', async () => {
    const { teacher, end } = await begin();
    const page = await teacher('#/students/s5');
    await page.button('WhatsApp').click();
    const words = (name) => page.dialog.getByRole('link', { name }).getAttribute('href').then((href) => decodeURIComponent(href)); // prettier-ignore
    assert.equal(
      await words('Напомнить об уроке'),
      'https://wa.me/77010000006?text=Ассаляму алейкум, Айша! Напоминаю: урок сегодня в 13:00 по Астане. Ссылка: https://meet.example.com/academy',
    );
    assert.match(await words('Напомнить о задании'), /Жду ваше чтение: Сура «Аль-Фатиха», аяты 1-4\./);
    assert.match(await words('Напомнить об оплате'), /Ваш пакет уроков закончился/);
    assert.equal(await words('Просто открыть переписку'), 'https://wa.me/77010000006');
    await end();
  });
});
