/*
 * Swadreef Academy cabinet, demo. One page, two roles:
 *   student: today, homework, practice with the 3D mouth model, reading passport, materials
 *   teacher: today's lessons, recordings to review, students and their passports
 * Nothing leaves the browser: the demo state is kept in localStorage and can be reset.
 * Views are named by the hash (#today, #homework ...), so a view can be linked or bookmarked.
 */
import { getLang, setLang, t } from './js/i18n.js';
import { makhrajViewerHtml, mountMakhrajViewer } from './js/features/makhraj-viewer.js';
import { marks, materials, rules, seed, seedComment, students, tasks } from './data.js';

const KEY = 'sw-academy-demo';
const ME = 's1'; // the student whose cabinet the demo shows
const TOTAL = 8; // lessons in a monthly package
const app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/* ───── state ───── */
const load = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.v === seed().v) return saved;
  } catch {
    /* no storage or a broken record: start fresh */
  }
  return seed();
};
let state = load();
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* the demo still works for this visit */
  }
};

/* ───── helpers ───── */
const ICONS = {
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  repeat: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.6M20 4v4.6h-4.6M20 12a8 8 0 0 1-13.7 5.6L4 15.4M4 20v-4.6h4.6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  video: '<rect x="3" y="6" width="12" height="12" rx="3"/><path d="M15 10.5l6-3v9l-6-3z"/>',
  play: '<path d="M8 5.5v13l11-6.500z" fill="currentColor"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.500 6.500 0 0 0 13 0M12 18v3"/>',
  pdf: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  img: '<rect x="3.5" y="4.500" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 4 3 3-2 4 3"/>',
  audio: '<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10.500v3"/>',
  cube: '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z"/><path d="M4 7.500l8 4.500 8-4.500M12 12v9"/>',
};
const icon = (name) =>
  `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

const locale = () => (getLang() === 'kk' ? 'kk-KZ' : 'ru-RU');
const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d;
};
const fmt = (d, opts) => new Intl.DateTimeFormat(locale(), opts).format(d);
const dateShort = (d) => fmt(d, { day: 'numeric', month: 'long' });
const dateLong = (d) => fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
/* Days until the student's next lesson (0 = today) */
const nextIn = (s) => {
  for (let i = 0; i < 7; i++) if (s.days.includes(day(i).getDay())) return i;
  return 0;
};
const inDays = (n) => (n === 0 ? t('сегодня', 'бүгін') : n === 1 ? t('завтра', 'ертең') : t(`через ${n} дн.`, `${n} күннен кейін`));
const dueText = (n) =>
  n < 0 ? dateShort(day(n)) : n === 0 ? t('до сегодня', 'бүгінге дейін') : t(`до ${dateShort(day(n))}`, `${dateShort(day(n))} дейін`);

const student = (id) => students().find((s) => s.id === id);
const passport = (id) => {
  const r = state.rules[id];
  const sum = Object.values(r).reduce((a, b) => a + b, 0);
  return Math.round((sum / (Object.keys(r).length * 2)) * 100);
};
const STATUS = () => ({
  new: t('Нужно сделать', 'Орындау керек'),
  sent: t('На проверке', 'Тексерілуде'),
  checked: t('Проверено', 'Тексерілді'),
});
const LEVEL = () => [t('Впереди', 'Алда'), t('В работе', 'Жұмыста'), t('Освоено', 'Меңгерілді')];

const marksHtml = (m) => {
  const all = marks();
  const items = Object.entries(m || {}).filter(([, v]) => v);
  if (!items.length) return '';
  return `<ul class="marks">${items
    .map(([k, v]) => `<li class="${v}">${icon(v === 'ok' ? 'check' : 'repeat')}<span>${all[k][v]}</span></li>`)
    .join('')}</ul>`;
};
const commentOf = (h) => (h.comment === 'seed' ? seedComment() : h.comment || '');
const bar = (pct, label) => `<div class="meter" role="img" aria-label="${esc(label)}"><i style="--p:${pct}%"></i></div>`;
const head = (eyebrow, title, lead = '') =>
  `<header class="view-head"><p class="eyebrow">${eyebrow}</p><h1>${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}</header>`;

let toastTimer;
const toast = (text) => {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 3200);
};
const demoOnly = () =>
  toast(
    t(
      'В демо это не открывается. В настоящем кабинете здесь будет файл или ссылка.',
      'Демода бұл ашылмайды. Нақты кабинетте мұнда файл немесе сілтеме болады.',
    ),
  );

/* ───── student views ───── */
const hwCard = (h, { compact = false } = {}) => {
  const task = tasks()[h.id];
  const stepsDone = h.done.filter(Boolean).length;
  const canSend = h.status === 'new';
  const steps =
    h.status === 'new'
      ? `<ul class="todo">${task.steps
          .map(
            (s, i) =>
              `<li><label><input type="checkbox" id="${h.id}-step-${i}" data-act="step" data-id="${h.id}" data-i="${i}"${h.done[i] ? ' checked' : ''}><span>${s}</span></label></li>`,
          )
          .join('')}</ul>`
      : '';
  const review =
    h.status === 'checked'
      ? `<div class="review"><p class="mini">${t('Разбор устазы', 'Ұстаздың талдауы')}</p>${marksHtml(h.marks)}${commentOf(h) ? `<p class="quote-text">${esc(commentOf(h))}</p>` : ''}</div>`
      : h.status === 'sent'
        ? `<p class="hint">${t('Запись у устазы. Разбор придёт сюда.', 'Жазба ұстазда. Талдау осында келеді.')}</p>`
        : '';
  const send = canSend
    ? `<div class="actions"><button class="btn" type="button" data-act="send" data-id="${h.id}">${icon('mic')}<span>${t('Отправить запись', 'Жазбаны жіберу')}</span></button><span class="hint">${t(`Сделано ${stepsDone} из ${task.steps.length}`, `${task.steps.length} қадамның ${stepsDone} орындалды`)}</span></div>`
    : '';
  return `<article class="card glass hw" data-hw="${h.id}" data-status="${h.status}">
<div class="hw-top"><span class="badge ${h.status}">${STATUS()[h.status]}</span><span class="hint">${dueText(h.due)}</span></div>
<h3>${task.title}</h3>${compact && h.status !== 'new' ? '' : steps}${review}${send}</article>`;
};

const studentToday = () => {
  const me = student(ME);
  const n = nextIn(me);
  const used = state.used[ME];
  const mine = state.hw.filter((h) => h.sid === ME);
  const current = mine.find((h) => h.status === 'new');
  const last = mine.find((h) => h.status === 'checked');
  return `${head(t('Кабинет ученицы', 'Шәкірт кабинеті'), t(`Ассаляму алейкум, ${me.name}`, `Ассаламу алейкум, ${me.name}`))}
<div class="cols">
<article class="card glass dark lesson">
<p class="eyebrow">${t('Следующий урок', 'Келесі сабақ')}</p>
<h2>${dateLong(day(n))}, ${me.time}</h2>
<p class="lesson-meta">${inDays(n)} · ${me.format} · 50 ${t('минут', 'минут')}</p>
<p class="lesson-topic"><span>${t('Тема', 'Тақырып')}</span>${me.topic}</p>
<div class="actions"><button class="btn sand" type="button" data-act="demo">${icon('video')}<span>${t('Войти на урок', 'Сабаққа кіру')}</span></button><a class="btn glassy on-dark" href="#practice">${icon('cube')}<span>${t('3D-модель', '3D модель')}</span></a></div>
</article>
<div class="stack">
<article class="card glass">
<div class="row"><h3>${t('Пакет уроков', 'Сабақ пакеті')}</h3><b class="big">${used}<small> / ${TOTAL}</small></b></div>
${bar((used / TOTAL) * 100, t(`Пройдено ${used} из ${TOTAL} уроков`, `${TOTAL} сабақтың ${used} өтті`))}
<p class="hint">${t(`Осталось ${TOTAL - used} в этом месяце`, `Осы айда ${TOTAL - used} сабақ қалды`)}</p>
</article>
<article class="card glass">
<div class="row"><h3>${t('Паспорт чтения', 'Оқу паспорты')}</h3><b class="big">${passport(ME)}<small>%</small></b></div>
${bar(passport(ME), t(`Паспорт чтения: ${passport(ME)}%`, `Оқу паспорты: ${passport(ME)}%`))}
<a class="link" href="#progress">${t('Что уже освоено', 'Не меңгерілді')}${icon('arrow')}</a>
</article>
</div>
</div>
<div class="cols">
<section aria-labelledby="t-hw"><h2 class="h3 sub" id="t-hw">${t('Задание к уроку', 'Сабаққа тапсырма')}</h2>${current ? hwCard(current) : `<p class="card glass hint">${t('Новых заданий нет.', 'Жаңа тапсырма жоқ.')}</p>`}</section>
<section aria-labelledby="t-last"><h2 class="h3 sub" id="t-last">${t('Последний разбор', 'Соңғы талдау')}</h2>${last ? hwCard(last, { compact: true }) : `<p class="card glass hint">${t('Разборов пока нет.', 'Әзірге талдау жоқ.')}</p>`}</section>
</div>`;
};

const studentHomework = () => {
  const order = { new: 0, sent: 1, checked: 2 };
  const mine = state.hw.filter((h) => h.sid === ME).sort((a, b) => order[a.status] - order[b.status]);
  return `${head(t('Задания', 'Тапсырмалар'), t('Домашние задания', 'Үй тапсырмалары'), t('Отметьте шаги, отправьте запись чтения, и устаза разберёт её.', 'Қадамдарды белгілеп, оқу жазбасын жіберіңіз, ұстаз оны талдайды.'))}
<div class="list">${mine.map((h) => hwCard(h)).join('')}</div>`;
};

const studentPractice = () =>
  `${head(t('Практика', 'Жаттығу'), t('Откуда выходит каждая буква', 'Әр әріп қайдан шығады'), t('3D-модель рта и горла: выберите букву и посмотрите её место. Модель можно вращать и приближать.', 'Ауыз бен көмейдің 3D моделі: әріпті таңдап, орнын қараңыз. Модельді айналдыруға және жақындатуға болады.'))}
<div class="card glass viewer">${makhrajViewerHtml()}</div>`;

const passportList = (id, editable = false) =>
  `<ul class="passport">${rules()
    .map((r) => {
      const lv = state.rules[id][r.id];
      const label = `<span class="lv lv${lv}">${LEVEL()[lv]}</span>`;
      return editable
        ? `<li><span>${r.name}</span><button class="lv-btn" type="button" id="lv-${id}-${r.id}" data-act="level" data-sid="${id}" data-rule="${r.id}" aria-label="${esc(r.name + ': ' + LEVEL()[lv] + '. ' + t('Изменить', 'Өзгерту'))}">${label}</button></li>`
        : `<li><span>${r.name}</span>${label}</li>`;
    })
    .join('')}</ul>`;

const studentProgress = () => {
  const used = state.used[ME];
  return `${head(t('Прогресс', 'Ілгерілеу'), t('Паспорт чтения', 'Оқу паспорты'), t('Устаза отмечает здесь каждую тему, когда она получается в чтении.', 'Тақырып оқуда шыға бастағанда, ұстаз оны осында белгілейді.'))}
<div class="cols">
<article class="card glass">${bar(passport(ME), t(`Паспорт чтения: ${passport(ME)}%`, `Оқу паспорты: ${passport(ME)}%`))}${passportList(ME)}</article>
<div class="stack">
<article class="card glass"><h3>${t('Посещение', 'Қатысу')}</h3><ol class="dotsrow" aria-label="${esc(t(`Пройдено ${used} из ${TOTAL} уроков`, `${TOTAL} сабақтың ${used} өтті`))}">${Array.from({ length: TOTAL }, (_, i) => `<li class="${i < used ? 'on' : ''}">${i + 1}</li>`).join('')}</ol><p class="hint">${t(`Пройдено ${used} из ${TOTAL} уроков в этом месяце`, `Осы айда ${TOTAL} сабақтың ${used} өтті`)}</p></article>
<article class="card glass"><h3>${t('Разборов получено', 'Алынған талдаулар')}</h3><b class="big">${state.hw.filter((h) => h.sid === ME && h.status === 'checked').length}</b><a class="link" href="#homework">${t('Все задания', 'Барлық тапсырма')}${icon('arrow')}</a></article>
</div>
</div>`;
};

const studentMaterials = () =>
  `${head(t('Материалы', 'Материалдар'), t('Файлы к урокам', 'Сабақ файлдары'), t('Конспекты, схемы и аудио остаются у вас после урока.', 'Конспектілер, сызбалар мен аудио сабақтан кейін өзіңізде қалады.'))}
<ul class="files">${materials()
    .map(
      (m) =>
        `<li><button class="card glass file" type="button" data-act="demo"><span class="file-ic">${icon(m.kind)}</span><span class="file-text"><b>${m.title}</b><small>${m.meta}</small></span>${icon('arrow')}</button></li>`,
    )
    .join('')}</ul>`;

/* ───── teacher views ───── */
const queue = () => state.hw.filter((h) => h.status === 'sent');

const teacherToday = () => {
  const today = students()
    .map((s) => ({ ...s, n: nextIn(s) }))
    .sort((a, b) => a.n - b.n || a.time.localeCompare(b.time));
  const q = queue().length;
  return `${head(t('Кабинет устазы', 'Ұстаз кабинеті'), t('Ассаляму алейкум, устаза', 'Ассаламу алейкум, ұстаз'), dateLong(day(0)))}
<div class="stats">
<a class="card glass stat" href="#review"><b class="big">${q}</b><span>${t('записей ждут разбора', 'жазба талдауды күтуде')}</span></a>
<a class="card glass stat" href="#students"><b class="big">${students().length}</b><span>${t('учениц', 'шәкірт')}</span></a>
<div class="card glass stat"><b class="big">${today.filter((s) => s.n === 0).length}</b><span>${t('уроков сегодня', 'бүгінгі сабақ')}</span></div>
</div>
<section aria-labelledby="tt-next"><h2 class="h3 sub" id="tt-next">${t('Ближайшие уроки', 'Жақын сабақтар')}</h2>
<ul class="list">${today
    .map(
      (s) =>
        `<li class="card glass slot"><div class="slot-time"><b>${s.time}</b><small>${s.n === 0 ? t('сегодня', 'бүгін') : fmt(day(s.n), { weekday: 'short', day: 'numeric', month: 'short' })}</small></div><div class="slot-who"><b>${s.name}</b><small>${s.format} · ${s.topic}</small></div><button class="btn sm ${s.n === 0 ? '' : 'glassy'}" type="button" data-act="demo">${icon('video')}<span>${t('Начать', 'Бастау')}</span></button></li>`,
    )
    .join('')}</ul></section>`;
};

const reviewCard = (h) => {
  const s = student(h.sid);
  const all = marks();
  const draft = h.draft || {};
  return `<article class="card glass rv" data-rv="${h.id}">
<div class="hw-top"><b>${s.name}</b><span class="hint">${s.program}</span></div>
<h3>${tasks()[h.id].title}</h3>
<button class="player" type="button" data-act="demo">${icon('play')}<span class="wave" aria-hidden="true"></span><span>${t('Запись чтения', 'Оқу жазбасы')} · 0:48</span></button>
<fieldset class="mk"><legend>${t('Отметьте, что получилось и что повторить', 'Не шыққанын және нені қайталау керегін белгілеңіз')}</legend>
${Object.entries(all)
  .map(
    ([k, m]) =>
      `<div class="mk-row"><button type="button" class="mk-btn ok" id="mk-${h.id}-${k}-ok" data-act="mark" data-id="${h.id}" data-k="${k}" data-v="ok" aria-pressed="${draft[k] === 'ok'}">${icon('check')}<span>${m.ok}</span></button><button type="button" class="mk-btn again" id="mk-${h.id}-${k}-again" data-act="mark" data-id="${h.id}" data-k="${k}" data-v="again" aria-pressed="${draft[k] === 'again'}">${icon('repeat')}<span>${m.again}</span></button></div>`,
  )
  .join('')}</fieldset>
<div class="field"><label for="c-${h.id}">${t('Комментарий ученице', 'Шәкіртке пікір')}</label><textarea class="input" id="c-${h.id}" rows="3" data-comment="${h.id}" placeholder="${esc(t('Например: повторите слоги с ح ещё раз', 'Мысалы: ح бар буындарды тағы қайталаңыз'))}">${esc(h.draftComment || '')}</textarea></div>
<div class="actions"><button class="btn" type="button" data-act="review" data-id="${h.id}">${t('Отправить разбор', 'Талдауды жіберу')}${icon('arrow')}</button></div>
</article>`;
};

const teacherReview = () => {
  const q = queue();
  return `${head(t('Проверка', 'Тексеру'), t('Записи на разбор', 'Талдауға келген жазбалар'), t('Послушайте запись, отметьте пункты и напишите пару слов. Ученица увидит разбор в своём кабинете.', 'Жазбаны тыңдап, тармақтарды белгілеп, бір-екі сөз жазыңыз. Шәкірт талдауды өз кабинетінен көреді.'))}
<div class="list">${q.length ? q.map(reviewCard).join('') : `<p class="card glass empty">${icon('check')}<span>${t('Все записи разобраны.', 'Барлық жазба талданды.')}</span></p>`}</div>`;
};

const teacherStudents = () =>
  `${head(t('Ученицы', 'Шәкірттер'), t('Ученицы и их паспорта', 'Шәкірттер және паспорттары'), t('Нажмите на отметку темы, чтобы изменить её: впереди, в работе, освоено.', 'Тақырып белгісін басып өзгертіңіз: алда, жұмыста, меңгерілді.'))}
<div class="list">${students()
    .map((s) => {
      const used = state.used[s.id];
      return `<details class="card glass st" name="st"${s.id === (state.open || ME) ? ' open' : ''} data-st="${s.id}">
<summary><span class="avatar" aria-hidden="true">${s.name[0]}</span><span class="st-who"><b>${s.name}</b><small>${s.program} · ${s.format}</small></span><span class="st-num"><b>${passport(s.id)}%</b><small>${t('паспорт', 'паспорт')}</small></span><span class="st-num"><b>${used}/${TOTAL}</b><small>${t('уроков', 'сабақ')}</small></span></summary>
<div class="st-body">${passportList(s.id, true)}
<div class="actions"><button class="btn sm glassy" type="button" id="ls-${s.id}" data-act="lesson" data-sid="${s.id}"${used >= TOTAL ? ' disabled' : ''}>${icon('check')}<span>${t('Отметить проведённый урок', 'Өткен сабақты белгілеу')}</span></button></div></div>
</details>`;
    })
    .join('')}</div>`;

/* ───── frame ───── */
const VIEWS = {
  student: [
    ['today', () => t('Сегодня', 'Бүгін'), studentToday],
    ['homework', () => t('Задания', 'Тапсырмалар'), studentHomework],
    ['practice', () => t('3D-модель', '3D модель'), studentPractice],
    ['progress', () => t('Прогресс', 'Ілгерілеу'), studentProgress],
    ['materials', () => t('Материалы', 'Материалдар'), studentMaterials],
  ],
  teacher: [
    ['today', () => t('Сегодня', 'Бүгін'), teacherToday],
    ['review', () => t('Проверка', 'Тексеру'), teacherReview],
    ['students', () => t('Ученицы', 'Шәкірттер'), teacherStudents],
  ],
};
const route = () => {
  const name = location.hash.slice(1);
  const list = VIEWS[state.role];
  return list.find(([id]) => id === name) || list[0];
};

let viewer; // AbortController of the mounted 3D viewer
const render = ({ focus = false } = {}) => {
  viewer?.abort();
  viewer = null;
  const [id, , view] = route();
  document.documentElement.lang = getLang();
  document.title = `${route()[1]()} | Swadreef Academy`;
  document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === getLang())));
  document.querySelectorAll('[data-role]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.role === state.role)));
  document.querySelector('[data-role="student"]').textContent = t('Ученица', 'Шәкірт');
  document.querySelector('[data-role="teacher"]').textContent = t('Устаза', 'Ұстаз');
  document.getElementById('roles').setAttribute('aria-label', t('Чей кабинет показать', 'Кімнің кабинетін көрсету'));
  const q = queue().length;
  document.getElementById('tabs').innerHTML = VIEWS[state.role]
    .map(
      ([v, label]) =>
        `<a href="#${v}"${v === id ? ' aria-current="page"' : ''}>${label()}${state.role === 'teacher' && v === 'review' && q ? `<span class="count">${q}</span>` : ''}</a>`,
    )
    .join('');
  document.getElementById('tabs').setAttribute('aria-label', t('Разделы кабинета', 'Кабинет бөлімдері'));
  document.getElementById('demo-text').textContent = t(
    'Это демо: ученицы и записи вымышлены, изменения хранятся только в вашем браузере.',
    'Бұл демо: шәкірттер мен жазбалар ойдан алынған, өзгерістер тек браузеріңізде сақталады.',
  );
  document.getElementById('reset').textContent = t('Сбросить', 'Қалпына келтіру');
  // On a phone the row of tabs scrolls sideways: keep the open one in sight
  const tabs = document.getElementById('tabs');
  const on = tabs.querySelector('[aria-current]');
  tabs.scrollLeft = on.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2;
  app.innerHTML = view();
  if (id === 'practice' && state.role === 'student') {
    viewer = new AbortController();
    mountMakhrajViewer(app, viewer.signal);
  }
  if (focus) {
    scrollTo({ top: 0, behavior: 'instant' });
    app.focus({ preventScroll: true });
  }
};

/* ───── actions ───── */
const hw = (id) => state.hw.find((h) => h.id === id);
const actions = {
  demo: demoOnly,
  step: (d, el) => {
    hw(d.id).done[Number(d.i)] = el.checked;
  },
  send: (d) => {
    const h = hw(d.id);
    h.status = 'sent';
    h.done = h.done.map(() => true);
    toast(
      t(
        'Запись отправлена устазе. Переключитесь на «Устаза», чтобы разобрать её.',
        'Жазба ұстазға жіберілді. Оны талдау үшін «Ұстаз» бөліміне ауысыңыз.',
      ),
    );
  },
  mark: (d) => {
    const h = hw(d.id);
    h.draft = { ...h.draft, [d.k]: h.draft?.[d.k] === d.v ? null : d.v };
  },
  review: (d) => {
    const h = hw(d.id);
    const picked = Object.values(h.draft || {}).filter(Boolean).length;
    if (!picked) return toast(t('Отметьте хотя бы один пункт.', 'Кемінде бір тармақты белгілеңіз.'));
    h.status = 'checked';
    h.marks = h.draft;
    h.comment = h.draftComment || '';
    delete h.draft;
    delete h.draftComment;
    toast(
      t(
        `Разбор отправлен: ${student(h.sid).name} увидит его в заданиях.`,
        `Талдау жіберілді: ${student(h.sid).name} оны тапсырмалардан көреді.`,
      ),
    );
  },
  level: (d) => {
    state.rules[d.sid][d.rule] = (state.rules[d.sid][d.rule] + 1) % 3;
    state.open = d.sid;
  },
  lesson: (d) => {
    state.used[d.sid] = Math.min(TOTAL, state.used[d.sid] + 1);
    state.open = d.sid;
  },
};

/* What is typed in a comment is kept as a draft, so marking a point does not lose it */
app.addEventListener('input', (e) => {
  const id = e.target.dataset?.comment;
  if (!id) return;
  hw(id).draftComment = e.target.value;
  save();
});
app.addEventListener('toggle', (e) => e.target.open && e.target.dataset?.st && ((state.open = e.target.dataset.st), save()), true);

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act],[data-lang],[data-role],#reset');
  if (!el || el.disabled) return;
  const d = el.dataset;
  const active = document.activeElement?.id;
  if (d.lang) setLang(d.lang);
  else if (d.role) {
    state.role = d.role;
    if (location.hash && location.hash !== '#today') history.replaceState(null, '', '#today');
  } else if (el.id === 'reset') {
    state = { ...seed(), role: state.role };
    toast(t('Демо сброшено к началу.', 'Демо бастапқы күйге келтірілді.'));
  } else {
    if (el.type === 'checkbox') return; // handled on change
    actions[d.act](d, el);
    if (d.act === 'demo') return;
  }
  save();
  render();
  if (active) document.getElementById(active)?.focus({ preventScroll: true });
});
app.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset?.act !== 'step') return;
  actions.step(el.dataset, el);
  save();
  render();
  document.getElementById(el.id)?.focus({ preventScroll: true });
});
addEventListener('hashchange', () => render({ focus: true }));

document.documentElement.classList.replace('no-js', 'js');
const top = document.getElementById('bar');
addEventListener('scroll', () => top.classList.toggle('scrolled', scrollY > 24), { passive: true });
render();
