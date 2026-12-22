// The teacher's tools in the real app: students, groups, the schedule, homework, reviews, files.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cleanUp, launch, startAcademy, STUDENT, TEACHER, visitor, wav } from './academy-kit.mjs';

let browser;
before(async () => (browser = await launch()));
after(() => cleanUp(browser));

/** Every test has an academy of its own, so they can run side by side. */
const begin = async (hash = '', options = {}) => {
  const app = await startAcademy();
  const page = await visitor(browser, app.url, { login: TEACHER, hash, ...options });
  return {
    app,
    page,
    student: (more = {}) => visitor(browser, app.url, { login: STUDENT, size: 'phone', ...more }),
    end: async (...others) => {
      await Promise.all([page.done(/ status of 400 /), ...others.map((p) => p.done())]); // 400: a form with a mistake in it
      assert.deepEqual(app.errors, []);
      app.close();
    },
  };
};
const save = (page, name = 'Сохранить') => page.dialog.getByRole('button', { name, exact: true }).click();
const chips = (page) => page.dialog.locator('.pill');

describe('teacher tools', { concurrency: 3, timeout: 60000 }, () => {
  it('a student: details, passport, payments, archive and back', async () => {
    const { page, student, end } = await begin('#/students/s1');
    const her = await student({ hash: '#/progress' });
    await page.button('Изменить').click();
    await page.dialog.getByLabel('Имя').fill('');
    await save(page);
    await page.dialog.locator('[data-field=name] .error').waitFor();
    await page.dialog.getByLabel('Имя').fill('Ada Lovelace');
    await page.dialog.getByRole('button', { name: 'Добавить время' }).click();
    await save(page);
    await page.toast('Сохранено');
    await page.getByRole('heading', { level: 1, name: 'Ada Lovelace' }).waitFor();

    await page.getByRole('group', { name: 'Гунна' }).getByRole('button', { name: 'В работе' }).click();
    await page.getByRole('group', { name: 'Гунна' }).locator('.lv1[aria-pressed=true]').waitFor();
    await her.look();
    await her.locator('.passport li', { hasText: 'Гунна' }).getByText('В работе').waitFor();
    assert.ok(!(await her.locator('body').innerText()).includes('хвалить чаще'), 'a private note is shown to the student');

    const left = async () => Number((await page.state()).students.find((x) => x.id === 's1').balance.left);
    const before = await left();
    await page.button('Записать оплату').click();
    await page.dialog.getByLabel('Уроков').fill('4');
    await save(page, 'Записать');
    await page.toast('Оплата записана');
    assert.equal(await left(), before + 4);
    await page.button(/^Удалить оплату от 11/).click();
    await save(page, 'Удалить');
    await page.toast('Оплата удалена');
    assert.equal(await left(), before);

    await page.button('Перенести в архив').click();
    await save(page, 'В архив');
    await page.toast('Ученица в архиве');
    await her.look();
    await her.getByRole('heading', { name: 'Вход в кабинет' }).waitFor();
    await page.button('Вернуть').click();
    await page.toast('Ученица вернулась');
    await end(her);
  });

  it('groups: made, filled, renamed; one with people in it cannot be deleted', async () => {
    const { page, end } = await begin('#/students/groups');
    await page.button('Новая группа').click();
    await page.dialog.getByLabel('Название').fill('Вечерняя группа');
    await page.dialog.getByRole('button', { name: 'Добавить время' }).click();
    await save(page, 'Создать');
    await page.toast('Группа создана');
    const group = page.locator('[data-group]', { hasText: 'Вечерняя группа' });
    await group.getByRole('button', { name: /^Удалить/ }).waitFor();

    await page.go('students/s2');
    await page.button('Изменить').click();
    await page.dialog.getByRole('button', { name: 'В группе' }).click();
    const id = (await page.state()).classes.find((c) => c.title === 'Вечерняя группа').id;
    await page.dialog.getByLabel('Группа', { exact: true }).selectOption(id);
    await save(page);
    await page.toast('Сохранено');
    await page.go('students/groups');
    await group.getByRole('link', { name: /Мадина/ }).waitFor();
    assert.equal(await group.getByRole('button', { name: /^Удалить/ }).count(), 0);
    const lessons = (await page.state()).lessons.filter((l) => l.class_id === id);
    assert.ok(lessons.length >= 4, 'the group has lessons for a month ahead');
    await end();
  });

  it('lessons: moved, cancelled, brought back; the student sees it', async () => {
    const { page, student, end } = await begin('#/schedule');
    const her = await student();
    await her.getByText('Сегодня, 12:00').waitFor();
    await page.locator('.day.today .event', { hasText: 'Амина' }).click();
    await page.button('Перенести').click();
    await page.dialog.getByLabel('Время, Астана').fill('13:20');
    await page.getByText('Это время занято: Айша, 13:00.').waitFor();
    await page.dialog.getByLabel('Время, Астана').fill('16:30');
    await save(page, 'Перенести');
    await page.toast('Урок перенесён');
    await her.look();
    await her.getByText('Сегодня, 16:30').waitFor();
    await her.getByText('Урок перенесён на это время').waitFor();

    await her.locator('.lesson').getByRole('button', { name: 'Перенести или пропустить' }).click();
    await her.getByText('До урока меньше 24 часов').waitFor();
    await her.dialog.getByLabel(/^Что случилось/).fill('Поездка, можно в субботу');
    await her.button('Предупредить устазу').click();
    await her.getByText('Вы предупредили, что не придёте').waitFor();
    await page.look();
    await page.locator('.event.away', { hasText: 'Амина' }).click();
    await page.getByText('Поездка, можно в субботу').waitFor();

    await page.dialog.getByRole('button', { name: 'Отменить урок' }).click();
    await page.toast('Урок отменён');
    await her.look();
    await her.getByText('Суббота, 13:00').waitFor();
    await page.locator('.event.cancelled', { hasText: 'Амина' }).click();
    await page.dialog.getByRole('button', { name: 'Вернуть урок' }).click();
    await page.toast('снова в расписании');
    await end(her);
  });

  it('a held lesson: attendance of a group, correction, undoing', async () => {
    const { app, page, end } = await begin('#/today');
    app.later(4 * 864e5 + 6 * 36e5); // Sunday evening, the group's lesson is over
    await page.look();
    const row = page.locator('[data-lesson]', { hasText: 'Группа выходного дня' }).last();
    await row.getByRole('button', { name: 'Отметить' }).click();
    const used = async () => Object.fromEntries((await page.state()).students.map((x) => [x.id, x.balance.used]));
    const before = await used();
    const mark = (name, what) => page.dialog.getByRole('group', { name, exact: true }).getByRole('button', { name: what }).click();
    await mark('Дана', 'Предупредила');
    await mark('Сабина', 'Пропуск');
    await save(page);
    await page.toast('Урок отмечен');
    const after = await used();
    assert.deepEqual([after.s3 - before.s3, after.s4 - before.s4], [1, 0], 'missed counts, warned does not');
    await row.locator('.slot-main').click();
    await page.dialog.getByRole('button', { name: 'Снять отметку' }).click();
    await page.toast('Отметка снята');
    assert.deepEqual(await used(), before);
    await end();
  });

  it('homework: checks, a group at once, an earlier task again, another date, removing', async () => {
    const { page, end } = await begin('#/tasks');
    await page.button('Задать').click();
    await save(page, 'Задать');
    await page.getByText('Выберите, кому задать').waitFor();
    await page.dialog.getByLabel('Взять из прошлых').selectOption({ label: 'Сура «Аль-Ихлас» целиком' });
    assert.equal(await page.dialog.getByLabel('Что сделать').inputValue(), 'Сура «Аль-Ихлас» целиком');
    await page.dialog.getByRole('button', { name: 'Группа выходного дня' }).click();
    assert.deepEqual(await chips(page).evaluateAll((all) => all.filter((x) => x.querySelector('input').checked).map((x) => x.innerText)), [
      'Дана',
      'Зейнеп',
      'Сабина',
    ]);
    await save(page, 'Задать');
    await page.toast('Задание отправлено');
    await page.go('tasks/open');
    const card = page.locator('article', { hasText: 'Аль-Ихлас' });
    assert.equal(await card.locator('li').count(), 3);
    await card.getByRole('button', { name: 'Изменить срок: Дана' }).click();
    await page.dialog.getByLabel('Срок').fill('2026-03-20');
    await save(page);
    await page.toast('Срок изменён');
    await page.locator('article', { hasText: 'до 20 марта' }).getByText('Дана').waitFor();
    await card.getByRole('button', { name: 'Убрать задание: Зейнеп' }).click();
    await save(page, 'Убрать');
    await page.toast('Задание убрано');
    await end();
  });

  it('a review: the draft survives leaving at once, a voice answer reaches the student', async () => {
    const { page, student, end } = await begin('#/tasks');
    await page.locator('[data-review]', { hasText: 'Амина' }).click();
    await page.button('Гунна слышна').click();
    await page.getByLabel('Комментарий').fill('Хорошее начало');
    await page.go('students'); // before the draft had time to be saved by itself
    await page.go('tasks');
    await page.locator('[data-review]', { hasText: 'есть черновик' }).click();
    assert.equal(await page.getByLabel('Комментарий').inputValue(), 'Хорошее начало');
    assert.equal(await page.button('Гунна слышна').getAttribute('aria-pressed'), 'true');
    await page.button('Ответить голосом').click();
    await page.locator('.rec').waitFor();
    await page.waitForTimeout(1300);
    await page.button('Готово', true).click();
    await page.getByRole('group', { name: 'Голосовой ответ' }).waitFor();
    await page.button('Принять').click();
    await page.toast('Разбор у ученицы: Амина');

    const her = await student();
    assert.equal(await her.locator('.task-row', { hasText: 'Новый разбор' }).count(), 2);
    await her.locator('.task-row', { hasText: 'Мадд в словах' }).click();
    const voice = her.getByRole('group', { name: 'Голосовой ответ устазы' });
    await voice.getByRole('button', { name: 'Слушать' }).click();
    await voice.getByRole('button', { name: 'Пауза' }).waitFor();
    await her.go('today');
    await her.locator('.task-row', { hasText: 'Новый разбор' }).first().waitFor();
    assert.equal(await her.locator('.task-row', { hasText: 'Новый разбор' }).count(), 1, 'an opened review is not new any more');
    await end(her);
  });

  it('files: a PDF for one student, a link for all, changed and deleted', async () => {
    const { page, student, end } = await begin('#/materials');
    await page.button('Добавить').click();
    await page.dialog
      .locator('input[type=file]')
      .setInputFiles({ name: 'madd_table.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 table') });
    assert.equal(await page.dialog.getByLabel('Название').inputValue(), 'madd table');
    await page.dialog.getByText('Видят все мои ученицы').click();
    await save(page, 'Добавить');
    await page.getByText('Выберите хотя бы одну ученицу').waitFor();
    await chips(page).filter({ hasText: 'Мадина' }).click();
    await save(page, 'Добавить');
    await page.toast('Материал добавлен');

    await page.button('Добавить').click();
    await page.dialog.getByRole('button', { name: 'Ссылка' }).click();
    await page.dialog.getByLabel('Название').fill('Словарь');
    await page.dialog.getByLabel('Адрес').fill('javascript:alert(1)');
    await save(page, 'Добавить');
    await page.dialog.locator('[data-field=url] .error').waitFor();
    await page.dialog.getByLabel('Адрес').fill('example.com/words');
    await save(page, 'Добавить');
    await page.toast('Материал добавлен');

    const her = await student({ hash: '#/materials' });
    await her.getByText('Словарь').waitFor();
    assert.equal(await her.getByText('madd table').count(), 0, 'a file for another student is shown');
    await page.button('Удалить: Словарь').click();
    await save(page, 'Удалить');
    await page.toast('Материал удалён');
    await her.look();
    await her.getByText('Словарь').waitFor({ state: 'detached' });
    await end(her);
  });

  it('a review without internet: words, a started moment and a voice answer wait for it', async () => {
    const { app, page, student } = await begin('#/tasks');
    await page.locator('[data-review]', { hasText: 'Амина' }).click();
    await page.button('Гунна слышна').click();
    await page.button('Прочитать ещё раз').click();
    await page.getByText('Скажите, что прочитать иначе').waitFor(); // praise alone is no reason to read again
    await page.getByText('Черновик сохранён').waitFor();
    await page.context().setOffline(true);
    await page.getByLabel('Комментарий').fill('Первые слова');
    await page.getByText('Нет связи. Черновик сохранится').waitFor();
    await page.button('Ответить голосом').click();
    await page.locator('.rec').waitFor();
    assert.ok(await page.button('Принять').isDisabled(), 'an unfinished answer is not cut off');
    await page.waitForTimeout(1300);
    await page.button('Готово', true).click();
    await page.button('Отправить ещё раз').waitFor();
    await page.getByLabel('Комментарий').fill('Первые слова и ещё');
    await page.context().setOffline(false);
    await page.button('Удалить голосовой ответ').waitFor();
    await page.getByText('Черновик сохранён').waitFor();
    assert.equal(await page.getByLabel('Комментарий').inputValue(), 'Первые слова и ещё', 'the voice answer does not bring old words back');
    await page.button('Отметить этот момент').click();
    await page.getByLabel('Что сказать об этом месте').fill('Здесь мягче');
    await page.button('Принять').click(); // the moment was described but not added
    await page.toast('Разбор у ученицы');
    const her = await student();
    await her.locator('.task-row', { hasText: 'Мадд в словах' }).click();
    const review = her.locator('.recording').first();
    await review.getByText('Здесь мягче').waitFor();
    await review.getByText('Первые слова и ещё').waitFor();
    await her.done();
    await page.done(/ERR_INTERNET_DISCONNECTED| status of 400 /);
    app.close();
  });

  it('a recording replaced in the middle of a review: her words stay, the new one is listened to', async () => {
    const { app, page, student } = await begin('#/tasks');
    await page.locator('[data-review]', { hasText: 'Амина' }).click();
    await page.getByLabel('Комментарий').fill('Красиво');
    await page.getByText('Черновик сохранён').waitFor();
    const her = await student({ hash: '#/homework' });
    await her.locator('.task-row', { hasText: 'Мадд в словах' }).click();
    await her.button('Заменить запись').click();
    await her.locator('.send input[type=file]').setInputFiles({ name: 'new.wav', mimeType: 'audio/wav', buffer: wav(5) });
    await her.button('Отправить устазе').click();
    await her.toast('Запись у устазы');
    await page.button('Принять').click();
    await page.toast('прислала новую запись');
    assert.equal(await page.getByLabel('Комментарий').inputValue(), 'Красиво');
    await page.locator('.listen-bar').getByText('0:05').waitFor();
    await page.button('Принять').click();
    await page.toast('Разбор у ученицы');
    await Promise.all([page.done(/ status of 409 /), her.done()]);
    assert.deepEqual(app.errors, []);
    app.close();
  });

  it('what is typed is not lost by a slip; only what was changed is sent; a clash of times is said', async () => {
    const { page, end } = await begin('#/students/s1');
    await page.button('Изменить').click();
    await page.dialog.getByLabel('Имя').fill('Ada Lovelace');
    await page.keyboard.press('Escape');
    await page.getByText('Закрыть и не сохранять?').waitFor();
    await page.keyboard.press('Escape');
    await page.getByText('Закрыть и не сохранять?').waitFor({ state: 'detached' });
    assert.equal(await page.dialog.getByLabel('Имя').inputValue(), 'Ada Lovelace');
    const sent = page.waitForRequest((r) => r.method() === 'PATCH');
    await save(page);
    assert.deepEqual((await sent).postDataJSON(), { name: 'Ada Lovelace' });
    await page.toast('Сохранено');

    await page.button('Изменить').click();
    const other = (await page.state()).classes.find((c) => c.kind === 'group').slots[0];
    await page.dialog.getByRole('button', { name: 'Добавить время' }).click();
    await page.dialog.getByLabel('День недели').last().selectOption(String(other[0]));
    await page.dialog.getByLabel('Время', { exact: true }).last().fill(other[1]);
    await page.dialog.getByText('В это время уже занимаются: Группа выходного дня').waitFor();
    await page.keyboard.press('Escape');
    await page.button('Не сохранять').click();
    await page.dialog.waitFor({ state: 'detached' });
    await end();
  });

  it('someone who joined the group later is not marked for the lessons before', async () => {
    const { app, page, end } = await begin('#/students/s2');
    app.later(5 * 864e5); // Monday, the group had its lessons at the weekend
    await page.look();
    await page.button('Изменить').click();
    await page.dialog.getByRole('button', { name: 'В группе' }).click();
    await save(page);
    await page.toast('Сохранено');
    await page.go('today');
    await page.locator('[data-lesson]', { hasText: 'Группа выходного дня' }).first().getByRole('button', { name: 'Отметить' }).click();
    const pressed = (name) => page.dialog.getByRole('group', { name, exact: true }).locator('[aria-pressed=true]').count();
    assert.deepEqual([await pressed('Дана'), await pressed('Мадина')], [1, 0]);
    await save(page);
    await page.toast('Урок отмечен');
    await end();
  });
});
