// The whole road of one student through the real app: invitation, lesson, homework, recording, review. And the door: signing in.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cleanUp, launch, PASS, startAcademy, STUDENT, TEACHER, visitor, wav } from './academy-kit.mjs';

let browser;
before(async () => (browser = await launch()));
after(() => cleanUp(browser));

const record = async (page, name = 'Записать чтение') => {
  await page.button(name).click();
  await page.locator('.rec').waitFor();
  await page.waitForTimeout(1300); // a recording has to be at least a second long
  await page.button('Закончить').click();
  await page.getByText('Послушайте себя перед отправкой').waitFor();
};

describe('the academy app', { concurrency: 3, timeout: 60000 }, () => {
  it('from an empty academy to an accepted reading', async () => {
    const app = await startAcademy({ people: false });
    /* the head teacher opens her account */
    const head = await visitor(browser, app.url, { hash: app.first.split('/').slice(3).join('/') });
    await head.getByLabel('Как к вам обращаться').fill('Ada Lovelace');
    await head.getByLabel('Телефон или email для входа').fill('8 701 000 00 01');
    await head.getByLabel('Пароль', { exact: true }).fill('short');
    await head.button('Открыть кабинет').click();
    await head.locator('[data-field=password] .error').waitFor();
    await head.getByLabel('Пароль', { exact: true }).fill(PASS);
    await head.button('Открыть кабинет').click();
    await head.getByRole('heading', { name: 'Ассаляму алейкум, Ada Lovelace' }).waitFor();

    /* and adds the first student */
    await head.link('Добавить ученицу').click();
    await head.dialog.getByLabel('Имя').fill('Grace Hopper');
    await head.dialog.getByLabel(/^Телефон/).fill('+7 701 000 00 02');
    await head.dialog.getByText('Уроки уже оплачены').click();
    await head.button('Добавить и получить ссылку').click();
    const link = await head.locator('[data-link]').inputValue();
    assert.match(link, /#\/join\/[a-z0-9]{32}$/);
    await head.dialog.getByRole('button', { name: 'Закрыть' }).click();
    await head.getByText('Она ещё не открыла приглашение').waitFor();

    /* who opens the link on her phone and chooses a password */
    const her = await visitor(browser, app.url, { size: 'phone', hash: link.split('/').slice(3).join('/') });
    await her.getByRole('heading', { name: 'Ассаляму алейкум, Grace Hopper' }).waitFor();
    assert.equal(await her.getByLabel('Телефон или email для входа').inputValue(), '+77010000002');
    await her.getByLabel('Пароль', { exact: true }).fill(PASS);
    await her.button('Открыть кабинет').click();
    await her.getByText('Пока не назначен').waitFor();
    await head.look();
    await head.getByText('Она ещё не открыла приглашение').waitFor({ state: 'detached' });

    /* the link works once */
    const late = await visitor(browser, app.url, { hash: link.split('/').slice(3).join('/') });
    await late.getByRole('heading', { name: 'Ссылка не работает' }).waitFor();
    await late.done(/ 40\d /);

    /* a lesson today, held an hour ago */
    await head.go('schedule');
    await head.button('Урок', true).click();
    await head.dialog.getByLabel('Время, Астана').fill('09:00');
    await head.dialog.getByRole('button', { name: 'Добавить' }).click();
    await head.toast('Урок добавлен');
    await head.go('today');
    await head.button('Отметить').click();
    await head.dialog.getByLabel(/^Тема урока/).fill('Мадд, аяты 1-4');
    await head.dialog.getByRole('button', { name: 'Сохранить' }).click();

    /* homework straight from the message */
    await head.locator('.toast').getByRole('button', { name: 'Задать домашнее' }).click();
    await head.dialog.getByLabel('Что сделать').fill('Сура «Аль-Фатиха»');
    await head.dialog.getByLabel(/^Шаги/).fill('Послушать образец\nПрочитать пять раз');
    await head.button('Задать', true).last().click();
    await head.toast('Задание отправлено');

    /* she ticks the steps, records, listens and sends */
    await her.look();
    await her.getByText('Осталось 7 уроков').first().waitFor();
    await her.locator('[data-task]').click();
    await her.getByText('Послушать образец').click();
    await her.getByText('Прочитать пять раз').click();
    await record(her);
    await her.go('today'); // a look at another page does not lose the recording
    await her.locator('[data-task]').click();
    await her.button('Записать заново').click(); // nor does leaving in the middle of one
    await her.button('Записать чтение').click();
    await her.locator('.rec').waitFor();
    await her.waitForTimeout(1300);
    await her.go('progress');
    await her.go('homework');
    await her.locator('[data-task]').click();
    await her.getByLabel(/^Вопрос или замечание/).fill('Верно ли последнее слово?');
    await her.button('Отправить устазе').click();
    await her.toast('Запись у устазы');
    await her.reload();
    await her.locator('.todo').waitFor();
    assert.deepEqual(await her.locator('.todo input').evaluateAll((all) => all.map((x) => x.checked)), [true, true]);

    /* the teacher listens and asks to read once more */
    await head.look();
    await head.link('Слушать и разбирать').click();
    await head.getByText('Верно ли последнее слово?').waitFor();
    await head.button('Прочитать ещё раз').click();
    await head.getByRole('alert').waitFor(); // an empty review says nothing to the student
    await head.button('Выровнять мадды').click();
    await head.button('Отметить этот момент').click();
    await head.getByLabel('Что сказать об этом месте').fill('Тяните дольше');
    await head.button('Добавить', true).click();
    await head.getByLabel('Комментарий').fill('Почти готово!');
    await head.button('Прочитать ещё раз').click();
    await head.toast('прочитает ещё раз');

    await her.look();
    await her.locator('article', { hasText: 'Почти готово!' }).getByText('Тяните дольше').waitFor();
    await her.getByRole('heading', { name: 'Прочитайте ещё раз' }).waitFor();
    await record(her);
    await her.button('Отправить устазе').click();
    await her.toast('Запись у устазы');

    await head.look();
    await head.go('tasks');
    await head.locator('[data-review]', { hasText: '2-я запись' }).click();
    await head.getByText('Почти готово!').waitFor(); // what she wrote last time
    await head.button('МашаАллах, очень хорошо!').click();
    await head.button('Принять').click();
    await head.getByText('Все записи разобраны.').waitFor();

    await her.look();
    await her.locator('.view-head .badge.done').waitFor();
    assert.equal(await her.locator('[data-recording]').count(), 2);
    await her.go('today');
    await her.getByText('Всё сделано').waitFor();
    await her.go('progress');
    await her.getByText('Мадд, аяты 1-4').waitFor();

    await her.done();
    await head.done(/ 400 /);
    assert.deepEqual(app.errors, []);
    app.close();
  });

  it('the door: mistakes are explained, the page she came for opens after signing in', async () => {
    const app = await startAcademy();
    const page = await visitor(browser, app.url, { hash: '#/progress', size: 'phone' });
    const enter = async (login, password) => {
      await page.getByLabel('Телефон или email').fill(login);
      await page.getByLabel('Пароль', { exact: true }).fill(password);
      await page.button('Войти').click();
    };
    await enter('', '');
    await page.getByRole('alert').waitFor();
    await enter(STUDENT, 'not my password');
    await page.getByText('Телефон или пароль не подходят').waitFor();
    /* Enter pressed twice on a slow network: the form is sent once, and not in the address */
    let asked = 0;
    await page.route('**/api/login', async (r) => {
      asked++;
      await new Promise((done) => setTimeout(done, 500));
      await r.continue();
    });
    await page.getByLabel('Телефон или email').fill('8 (701) 000-00-02');
    await page.getByLabel('Пароль', { exact: true }).fill(PASS);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.getByRole('heading', { name: 'Паспорт чтения' }).waitFor();
    assert.deepEqual([asked, new URL(page.url()).search], [1, '']);

    await page.link('Профиль').click();
    await page.button('Выйти', true).click();
    await page.getByRole('heading', { name: 'Вход в кабинет' }).waitFor();
    await page.goBack().catch(() => {});
    await page.getByRole('heading', { name: 'Вход в кабинет' }).waitFor();
    assert.equal((await page.state()).role, null);

    await enter(TEACHER, PASS);
    await page.getByRole('heading', { name: /Ассаляму алейкум/ }).waitFor();
    await page.done(/ 40\d /);
    app.close();
  });

  it('guessing a password is slowed down, in words a person understands', async () => {
    const app = await startAcademy();
    const page = await visitor(browser, app.url);
    await page.getByLabel('Телефон или email').fill(STUDENT);
    for (let i = 0; i < 12 && !(await page.getByText('Слишком много попыток').count()); i++) {
      await page.getByLabel('Пароль', { exact: true }).fill('guess number ' + i);
      await page.button('Войти').click();
      await page.getByRole('alert').waitFor();
    }
    await page.getByText('Слишком много попыток').waitFor();
    await page.done(/ 4\d\d /);
    app.close();
  });

  it('a new password closes the other devices; a second teacher gets a cabinet of her own', async () => {
    const app = await startAcademy();
    const [here, there] = await Promise.all([
      visitor(browser, app.url, { login: TEACHER, hash: '#/profile' }),
      visitor(browser, app.url, { login: TEACHER }),
    ]);
    await here.button('Сменить пароль').click();
    await here.getByLabel('Нынешний пароль').fill('wrong one');
    await here.getByLabel('Новый пароль').fill('three plain words');
    await here.button('Сменить пароль').click();
    await here.locator('[data-field=current] .error').waitFor();
    await here.getByLabel('Нынешний пароль').fill(PASS);
    await here.button('Сменить пароль').click();
    await here.toast('Пароль изменён');
    await there.look();
    await there.getByRole('heading', { name: 'Вход в кабинет' }).waitFor();

    await here.button('Добавить устазу').click();
    await here.dialog.getByLabel('Имя').fill('Grace Hopper');
    await here.button('Добавить и получить ссылку').click();
    const link = await here.locator('[data-link]').inputValue();
    const second = await visitor(browser, app.url, { hash: link.split('/').slice(3).join('/') });
    await second.getByLabel('Телефон или email для входа').fill('grace@example.com');
    await second.getByLabel('Пароль', { exact: true }).fill(PASS);
    await second.button('Открыть кабинет').click();
    await second.getByText('Начните с первой ученицы').waitFor();
    assert.equal((await second.state()).students.length, 0);

    await here.dialog.getByRole('button', { name: 'Закрыть' }).click();
    await here.button('Отключить: Grace Hopper').click();
    await here.dialog.getByRole('button', { name: 'Отключить' }).click();
    await here.toast('Устаза отключена');
    await second.look();
    await second.getByRole('heading', { name: 'Вход в кабинет' }).waitFor();
    await Promise.all([here.done(/ 400 /), there.done(), second.done()]);
    app.close();
  });

  it('without a microphone she sends a ready file; a wrong file is explained; without internet nothing is lost', async () => {
    const app = await startAcademy();
    const her = await visitor(browser, app.url, { login: STUDENT, size: 'phone', permissions: [] });
    await her.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException('no', 'NotAllowedError');
      };
    });
    await her.reload();
    await her.go('homework');
    await her.locator('[data-task]').first().click();
    await her.button('Записать чтение').click();
    await her.getByText('Нет доступа к микрофону').waitFor();
    const choose = (file) => her.locator('.send input[type=file]').setInputFiles(file);
    await choose({ name: 'reading.wav', mimeType: 'audio/wav', buffer: wav(3) });
    await her.context().setOffline(true);
    await her.button('Отправить устазе').click();
    await her.locator('.toast.bad').waitFor();
    await her.context().setOffline(false);
    await her.button('Отправить устазе').click();
    await her.toast('Запись у устазы');
    await her.locator('[data-recording]').getByText('0:03').first().waitFor();
    await her.done(/ERR_INTERNET_DISCONNECTED/);
    app.close();
  });
});
