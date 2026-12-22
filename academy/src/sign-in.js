/* The door: signing in, and opening an account or setting a new password from a personal link. */
import {
  api,
  change,
  changeLang,
  getLang,
  go,
  html,
  Icon,
  refresh,
  route,
  t,
  toast,
  useBusy,
  useEffect,
  useState,
  whatsapp,
} from './lib.js';
import { ApiError, demo } from './api.js';
import { Input, Out, Password, Submit, useForm } from './ui.js';
import { errorText } from './text.js';

export const Mark = () => html`
  <svg class="mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
    <path d="M24 2c1.5 10 4 13 14 15-10 2-12.5 5-14 15-1.5-10-4-13-14-15 10-2 12.500-5 14-15z" fill="currentColor" />
    <path
      d="M6 36c7-3 13-1 18 3 5-4 11-6 18-3M9 43c6-2 11-1 15 3 4-4 9-5 15-3"
      fill="none"
      stroke="currentColor"
      stroke-width="2.6"
      stroke-linecap="round"
    />
  </svg>
`;

export const Lang = () => html`
  <div class="pick" role="group" aria-label="Язык / Тіл">
    ${[
      ['ru', 'RU', 'RU, русский'],
      ['kk', 'KZ', 'KZ, қазақша'],
    ].map(
      ([id, short, full]) =>
        html`<button key=${id} type="button" lang=${id} aria-label=${full} aria-pressed=${String(getLang() === id)} onClick=${() => changeLang(id)}>
          ${short}
        </button>`,
    )}
  </div>
`;

const Door = ({ children }) => html`
  <div class="door">
    <header class="door-top">
      <span class="brand"><${Mark} /><span>Swadreef <i>Academy</i></span></span>
      <${Lang} />
    </header>
    <main class="door-card card glass" id="main" tabindex="-1">${children}</main>
    <div class="door-photo" aria-hidden="true"></div>
  </div>
`;

/** The demo only: come in as the invented teacher or student. */
export const signInAs = async (role) => {
  try {
    if (!(await (await demo()).enter(role))) return toast(errorText({ code: 'demo_empty' }), { bad: true });
    history.replaceState(null, '', '#/today');
    await refresh();
    scrollTo(0, 0);
  } catch (err) {
    toast(errorText(err), { bad: true });
  }
};

const DemoDoor = () => {
  const [enter, busy] = useBusy(signInAs);
  return html`
    <div class="demo-door">
      <p>
        ${t(
          'Это демо. Люди и записи вымышлены, всё хранится только в вашем браузере.',
          'Бұл демо. Адамдар мен жазбалар ойдан алынған, бәрі тек браузеріңізде сақталады.',
        )}
      </p>
      <div>
        <button type="button" class="btn wide" disabled=${busy} onClick=${() => enter('student')}><${Icon} name="user" /><span>${t('Я ученица', 'Мен шәкіртпін')}</span></button>
        <p class="hint">${t('Откройте задание и запишите чтение.', 'Тапсырманы ашып, оқуыңызды жазыңыз.')}</p>
      </div>
      <div>
        <button type="button" class="btn wide" disabled=${busy} onClick=${() => enter('teacher')}><${Icon} name="people" /><span>${t('Я устаза', 'Мен ұстазбын')}</span></button>
        <p class="hint">${t('Послушайте запись и отметьте в ней моменты.', 'Жазбаны тыңдап, ішіндегі сәттерді белгілеңіз.')}</p>
      </div>
    </div>
  `;
};

const signIn = async (values, fail) => {
  const out = await change('POST', '/login', values, { onError: fail });
  if (out && !route().length) go('today', { replace: true }); // otherwise she gets the page she came for
  return out;
};

export const SignIn = () => {
  const form = useForm({ login: '', password: '' }, signIn);
  const forgot = t(
    'Ассаляму алейкум! Не могу войти в кабинет академии, пришлите, пожалуйста, новую ссылку.',
    'Ассаламу алейкум! Академия кабинетіне кіре алмай тұрмын, жаңа сілтеме жіберіңізші.',
  );
  const fields = html`
    <form class="form" method="post" onSubmit=${form.submit} novalidate>
      <${Input}
        form=${form}
        name="login"
        label=${t('Телефон или email', 'Телефон немесе email')}
        type="text"
        inputmode="email"
        autocomplete="username"
        autocapitalize="none"
        placeholder="+7 701 000 00 00"
      />
      <${Password} form=${form} label=${t('Пароль', 'Құпиясөз')} autocomplete="current-password" />
      <${Submit} form=${form} wide=${true}>${t('Войти', 'Кіру')}<//>
    </form>
  `;
  return html`
    <${Door}>
      <div class="door-head">
        <h1>${t('Вход в кабинет', 'Кабинетке кіру')}</h1>
        <p class="lead">${t('Уроки, задания и разборы в одном месте.', 'Сабақтар, тапсырмалар және талдаулар бір жерде.')}</p>
      </div>
      ${
        DEMO
          ? html`<${DemoDoor} />
            <details class="more"><summary>${t('Войти с паролем', 'Құпиясөзбен кіру')}</summary>${fields}</details>`
          : html`${fields}
            <p class="door-foot">
              ${t('Забыли пароль или нет ссылки? ', 'Құпиясөзді ұмыттыңыз ба немесе сілтеме жоқ па? ')}
              <${Out} href=${whatsapp(ACADEMY_PHONE, forgot)}>${t('Напишите устазе', 'Ұстазға жазыңыз')}<//>${t(
                ', она пришлёт новую.',
                ', ол жаңасын жібереді.',
              )}
            </p>`
      }
    <//>
  `;
};

export const Join = ({ token }) => {
  const [who, setWho] = useState(null); // the person the link is for, or an error
  const look = () => {
    setWho(null);
    api('POST', '/invite', { token }).then(setWho, setWho);
  };
  useEffect(look, [token]);
  if (!who) return html`<${Door}><p class="hint" role="status">${t('Открываем приглашение…', 'Шақыруды ашып жатырмыз…')}</p><//>`;
  if (who instanceof ApiError)
    return html`
      <${Door}>
        <div class="door-head">
          <h1>${who.code === 'network' ? t('Нет связи', 'Байланыс жоқ') : t('Ссылка не работает', 'Сілтеме жұмыс істемейді')}</h1>
          <p class="lead">${errorText(who)}</p>
          ${DEMO && who.code === 'invite_gone' && html`<p class="hint">${ONLY_HERE()}</p>`}
        </div>
        <div class="actions">
          ${
            who.code === 'network'
              ? html`<button type="button" class="btn" onClick=${look}>${t('Попробовать ещё раз', 'Қайта көру')}</button>`
              : html`<a class="btn" href="#/">${t('Войти с паролем', 'Құпиясөзбен кіру')}</a>
                <${Out} class="btn glassy" href=${whatsapp(ACADEMY_PHONE)}><${Icon} name="whatsapp" /><span>${t('Написать устазе', 'Ұстазға жазу')}</span><//>`
          }
        </div>
      <//>
    `;
  return html`<${Accept} token=${token} who=${who} />`;
};

/* the demo's academy is in one browser, and so are its links */
export const ONLY_HERE = () =>
  t('В демо личная ссылка открывается только в том браузере, где её создали.', 'Демода жеке сілтеме тек өзі жасалған браузерде ашылады.');

const Accept = ({ token, who }) => {
  const form = useForm(
    { name: who.name, login: who.login && !who.login.includes('@') ? '+' + who.login : who.login, password: '' },
    async (v, fail) => {
      try {
        await api('POST', '/invite/accept', { ...v, token });
      } catch (err) {
        return fail(err);
      }
      await refresh();
      go('today', { replace: true });
    },
  );
  return html`
    <${Door}>
      <div class="door-head">
        <h1>
          ${
            who.reset
              ? t('Новый пароль', 'Жаңа құпиясөз')
              : who.name
                ? t(`Ассаляму алейкум, ${who.name}`, `Ассаламу алейкум, ${who.name}`)
                : t('Ассаляму алейкум', 'Ассаламу алейкум')
          }
        </h1>
        <p class="lead">
          ${
            who.reset
              ? t('Придумайте новый пароль для своего кабинета.', 'Кабинетіңізге жаңа құпиясөз ойлап табыңыз.')
              : t('Придумайте пароль, и кабинет готов.', 'Құпиясөз ойлап тапсаңыз, кабинет дайын.')
          }
        </p>
      </div>
      ${
        who.instead &&
        html`<div class="note warn">
          <p>
            ${t(
              `Сейчас в этом браузере открыт кабинет: ${who.instead}. Ссылка для другого человека, и она работает один раз.`,
              `Қазір бұл браузерде ${who.instead} кабинеті ашық. Сілтеме басқа адамға арналған және бір рет қана жұмыс істейді.`,
            )}
          </p>
          <a class="link" href="#/today">${t('Вернуться в свой кабинет', 'Өз кабинетіме оралу')}</a>
        </div>`
      }
      <form class="form" method="post" onSubmit=${form.submit} novalidate>
        ${
          !who.reset &&
          html`<${Input} form=${form} name="name" label=${t('Как к вам обращаться', 'Сізді қалай атайық')} type="text" autocomplete="given-name" maxlength="80" />`
        }
        <${Input}
          form=${form}
          name="login"
          label=${t('Телефон или email для входа', 'Кіруге арналған телефон немесе email')}
          type="text"
          inputmode="email"
          autocomplete="username"
          autocapitalize="none"
          readonly=${who.reset}
          placeholder="+7 701 000 00 00"
        />
        <${Password}
          form=${form}
          label=${t('Пароль', 'Құпиясөз')}
          hint=${t('Не меньше 8 знаков. Например, три слова подряд.', 'Кемінде 8 таңба. Мысалы, қатар үш сөз.')}
          autocomplete="new-password"
        />
        <${Submit} form=${form} wide=${true}>${who.reset ? t('Сохранить и войти', 'Сақтау және кіру') : t('Открыть кабинет', 'Кабинетті ашу')}<//>
      </form>
    <//>
  `;
};
