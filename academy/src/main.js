/* Starts the app: the frame with the navigation, and which screen an address shows. */
import { render } from 'preact';
import {
  current,
  getLang,
  go,
  hideToast,
  html,
  Icon,
  refresh,
  route,
  t,
  toast,
  useApp,
  useBusy,
  useEffect,
  useRef,
  useState,
  useToast,
} from './lib.js';
import { demo, forgetFiles } from './api.js';
import { takes } from './audio.js';
import { errorText } from './text.js';
import { Avatar, Confirm } from './ui.js';
import { Join, Mark, SignIn, signInAs } from './sign-in.js';
import * as student from './student.js';
import * as lessons from './lessons.js';
import { ReviewPage, Tasks } from './tasks.js';
import { Students } from './students.js';
import { TeacherMaterials } from './materials.js';
import { Profile } from './profile.js';
import { Reading } from './reading.js';
import { Certificate, Summary } from './papers.js';
import { Report } from './report.js';
import { useAnswers } from './trainer.js';

/* Every screen: its icon and name in the navigation, what it shows, and an optional number that asks for attention.
   wide: in the navigation of a computer only; a phone has room for five, and gets there from another screen */
const PAGES = {
  student: {
    today: { icon: 'home', name: () => t('Сегодня', 'Бүгін'), view: student.Today, count: (s) => student.studentBadges(s).today },
    homework: {
      icon: 'task',
      name: () => t('Задания', 'Тапсырма'),
      view: student.Homework,
      count: (s) => student.studentBadges(s).homework,
    },
    reading: { icon: 'book', name: () => t('Чтение', 'Оқу'), view: Reading },
    practice: { icon: 'cube', name: () => t('Буквы', 'Әріптер'), view: student.Practice },
    progress: { icon: 'chart', name: () => t('Прогресс', 'Нәтиже'), view: student.Progress },
    materials: { icon: 'folder', name: () => t('Файлы', 'Файлдар'), view: student.Materials, wide: true },
    certificate: { under: 'progress', name: () => t('Сертификат', 'Сертификат'), view: Certificate },
    summary: { under: 'progress', name: () => t('Отчёт', 'Есеп'), view: Summary },
    profile: { view: Profile, name: () => t('Профиль', 'Профиль') },
  },
  teacher: {
    today: { icon: 'home', name: () => t('Сегодня', 'Бүгін'), view: lessons.Today },
    schedule: { icon: 'calendar', name: () => t('Расписание', 'Кесте'), view: lessons.Schedule },
    students: { icon: 'people', name: () => t('Ученицы', 'Шәкірттер'), view: Students },
    tasks: { icon: 'task', name: () => t('Задания', 'Тапсырма'), view: Tasks, count: (s) => s.queue.length },
    materials: { icon: 'folder', name: () => t('Файлы', 'Файлдар'), view: TeacherMaterials },
    report: { icon: 'chart', name: () => t('Отчёт', 'Есеп'), view: Report, wide: true },
    certificate: { under: 'students', name: () => t('Сертификат', 'Сертификат'), view: Certificate },
    summary: { under: 'students', name: () => t('Отчёт', 'Есеп'), view: Summary },
    review: { under: 'tasks', name: () => t('Разбор', 'Талдау'), view: ReviewPage },
    profile: { view: Profile, name: () => t('Профиль', 'Профиль') },
  },
};

const Nav = ({ s, pages, current }) => html`
  <nav class="nav-main" aria-label=${t('Разделы кабинета', 'Кабинет бөлімдері')}>
    <ul>
      ${Object.entries(pages)
        .filter(([, p]) => p.icon)
        .map(([id, p]) => {
          const n = p.count?.(s) ?? 0;
          return html`<li key=${id} class=${p.wide ? 'wide-only' : undefined}>
            <a href=${'#/' + id} aria-current=${current === id ? 'page' : undefined}>
              <span class="nav-ic"><${Icon} name=${p.icon} />${n > 0 && html`<span class="count"><span class="sr">${t('новых: ', 'жаңасы: ')}</span>${n}</span>`}</span>
              <span>${p.name()}</span>
            </a>
          </li>`;
        })}
    </ul>
  </nav>
`;

/* In the demo: whose eyes she looks through, and starting over */
const DemoBar = ({ s }) => {
  const [sure, ask] = useState(false);
  const [enter, busy] = useBusy((role) => role !== s.role && signInAs(role));
  const restart = async () => {
    await (await demo()).reset(getLang());
    forgetFiles();
    takes.clear();
    await signInAs(s.role);
    toast(t('Демо начато заново.', 'Демо қайта басталды.'));
  };
  return html`
    <aside class="demo-bar" aria-label=${t('Демо', 'Демо')}>
      <p>
        <b>${t('Демо', 'Демо')}</b>
        <span>${t('Люди вымышлены, всё хранится только в вашем браузере.', 'Адамдар ойдан алынған, бәрі тек браузеріңізде сақталады.')}</span>
      </p>
      <div class="pick" role="group" aria-label=${t('Чьими глазами смотреть', 'Кімнің көзімен қарау')}>
        ${[
          ['student', t('Ученица', 'Шәкірт')],
          ['teacher', t('Устаза', 'Ұстаз')],
        ].map(
          ([role, name]) =>
            html`<button key=${role} type="button" aria-pressed=${String(role === s.role)} disabled=${busy} onClick=${() => enter(role)}>${name}</button>`,
        )}
      </div>
      <button type="button" class="round small" aria-label=${t('Начать демо заново', 'Демоны қайта бастау')} title=${t('Начать заново', 'Қайта бастау')} onClick=${() => ask(true)}><${Icon} name="repeat" /></button>
    </aside>
    ${
      sure &&
      html`<${Confirm}
      title=${t('Начать демо заново?', 'Демоны қайта бастау керек пе?')}
      text=${t('Всё, что вы здесь сделали, исчезнет, и вымышленная академия станет такой, как в начале.', 'Осында жасағаныңыздың бәрі жойылып, ойдан алынған академия бастапқы қалпына келеді.')}
      yes=${t('Начать заново', 'Қайта бастау')}
      run=${restart}
      onClose=${() => ask(false)}
    />`
    }
  `;
};

/** What goes on by itself while a student is signed in. */
const Errands = ({ s }) => void useAnswers(s.me.id);

const Shell = ({ s }) => {
  const [page, id] = route();
  const pages = PAGES[s.role];
  const known = Object.hasOwn(pages, page ?? '');
  useEffect(() => {
    if (!known) go('today', { replace: true });
  }, [known, page]);
  const here = known ? page : 'today';
  const { view: View, name, under } = pages[here];

  /* a new screen starts at its top, and the heading is read aloud */
  const first = useRef(true);
  const address = here + '/' + (id ?? '');
  useEffect(() => {
    document.title = `${name()} | Swadreef Academy`;
    if (first.current) return void (first.current = false);
    if (document.querySelector('dialog[open]')) return;
    scrollTo(0, 0);
    document.querySelector('#main h1')?.focus({ preventScroll: true });
  }, [address]);
  useEffect(() => void (document.title = `${name()} | Swadreef Academy`), [getLang()]);

  const role = s.role === 'teacher' ? t('Устаза', 'Ұстаз') : t('Ученица', 'Шәкірт');
  return html`
    <div class=${'app ' + s.role}>
      <header class="top">
        <a class="brand" href="#/today" aria-label="Swadreef Academy"><${Mark} /><span>Swadreef <i>Academy</i></span></a>
        <${Nav} s=${s} pages=${pages} current=${under ?? here} />
        <a class="me" href="#/profile" aria-current=${here === 'profile' ? 'page' : undefined} aria-label=${`${s.me.name} ${role}, ${t('профиль', 'профиль')}`}>
          <${Avatar} name=${s.me.name} />
          <span class="me-text"><b>${s.me.name}</b><small>${role}</small></span>
        </a>
      </header>
      <div class="page">
        ${DEMO && html`<${DemoBar} s=${s} />`}
        <main id="main" tabindex="-1"><${View} key=${here} id=${id} /></main>
      </div>
      ${s.role === 'teacher' ? html`<${lessons.TaskOpener} />` : html`<${Errands} s=${s} />`}
    </div>
  `;
};

const Toast = () => {
  const note = useToast();
  const box = useRef();
  /* a popover, so it is seen above an open dialog too: whatever was shown last is on top.
     Browsers without popovers (iOS 16) show it as a plain box (see .toast in the styles), moved into the open dialog */
  useEffect(() => {
    if (!box.current.showPopover) return void ([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body).append(toasts);
    if (box.current.matches(':popover-open')) box.current.hidePopover();
    if (note) box.current.showPopover();
  }, [note?.id]);
  return html`
    <div class=${'toast' + (note?.bad ? ' bad' : '')} role="status" aria-live="polite" popover="manual" ref=${box}>
      ${note && html`<span>${note.text}</span>`}
      ${
        note?.action &&
        html`<button
        type="button"
        onClick=${() => {
          hideToast();
          note.action.run();
        }}
      >
        ${note.action.label}
      </button>`
      }
    </div>
  `;
};

const App = () => {
  const s = useApp();
  const [error, setError] = useState(null);
  const load = () => {
    setError(null);
    refresh().catch(setError);
  };
  useEffect(() => {
    load();
    /* what others have done appears by itself: when she comes back to the tab, and every minute while she looks */
    const quietly = () => document.visibilityState === 'visible' && current() && refresh().catch(() => {});
    document.addEventListener('visibilitychange', quietly);
    addEventListener('online', quietly);
    const id = setInterval(quietly, 60000);
    return () => {
      document.removeEventListener('visibilitychange', quietly);
      removeEventListener('online', quietly);
      clearInterval(id);
    };
  }, []);
  const [page, token] = route();
  let screen;
  if (page === 'join' && token) screen = html`<${Join} key=${token} token=${token} />`;
  else if (s?.role) screen = html`<${Shell} key=${s.role + s.me.id} s=${s} />`;
  else if (s) screen = html`<${SignIn} />`;
  else
    screen = html`<div class="splash">
      <${Mark} />
      ${
        error
          ? html`<p role="alert">${errorText(error)}</p>
            <button type="button" class="btn" onClick=${DEMO ? () => location.reload() : load}>${t('Попробовать ещё раз', 'Қайта көру')}</button>`
          : html`<p class="hint slow" role="status">${t('Открываем кабинет…', 'Кабинетті ашып жатырмыз…')}</p>`
      }
    </div>`;
  return html`<a class="skip" href="#main" onClick=${(e) => (e.preventDefault(), document.getElementById('main')?.focus())}>${t('К содержимому', 'Мазмұнға өту')}</a>
    ${screen}`;
};

document.documentElement.lang = getLang();
const root = document.getElementById('app');
root.textContent = '';
render(html`<${App} />`, root);
const toasts = document.body.appendChild(document.createElement('div'));
render(html`<${Toast} />`, toasts);
