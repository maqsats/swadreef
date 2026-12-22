/*
 * Student cabinet ("Личный кабинет"): gate texts, demo cabinet data, view labels, teaser. Content only.
 *
 * Exports (all functions, language resolved at call time):
 *
 *   DAY() -> 7 short weekday names indexed 0..6 where 0 = Sunday, 1 = Monday ... 6 = Saturday.
 *   weekdays() -> same indexing, full lowercase names. months() -> 12 genitive month names (January = 0),
 *   used for the "next lesson" line.
 *
 *   demo() -> a complete sample cabinet record (fictional). It has exactly the fields of a real record plus
 *   `demo: 1`. Real records are stored encrypted in cabinet.json, decrypt to JSON of the same shape, are
 *   written in ONE language only (plain strings, not per language) and get an extra `id` (hex string
 *   derived from the code) added by the loader.
 *
 *   Record shape that the cabinet view reads:
 *     demo   1 only in the sample; selects the 'Закрыть пример' button and the sample note
 *     id     (real records) unique id, used in the homework storage key
 *     n      student's first name, shown in the greeting
 *     p      programme line under the greeting (e.g. 'Таджвид с нуля, индивидуально')
 *     total  number of lessons in the month; the progress bar has this many segments
 *     done   number of finished lessons; segments 0..done-1 are filled. In `les`, lessons with index < done
 *            are finished, the lesson with index === done is the "next" one (marked 'следующий')
 *     meet   https URL of the video lesson (Google Meet); anything not starting with https:// counts as
 *            empty and shows the 'meetSoon' text instead of the join button
 *     days   weekly schedule, list of [weekday 0..6 (0 = Sunday), 'HH:MM'] in Astana time (UTC+5)
 *     note   optional message from the teacher (block omitted when empty)
 *     les    lessons, in order: [title, materials?, homework?]
 *              materials = list of [label, target]; target starting with https:// is an external link,
 *                          otherwise it is an image file key (img/<key>.webp) opened in a viewer, and the
 *                          label is used as the viewer alt text
 *              homework  = string; rendered as a checkbox the student can tick
 *     pass   reading passport, list of [title, text] (the view shows three: mastered, in work, next)
 *
 *   Next lesson rule: for each [weekday, 'HH:MM'] in `days` take the nearest occurrence at or after
 *   (now minus 50 minutes) in Astana time; the earliest one is shown as
 *   '<Weekday capitalised>, <day> <month>, HH:MM' (weekdays()/months() names). Empty `days` -> empty text.
 *
 *   localStorage keys:
 *     sw-code               the code as typed, saved only when 'Запомнить на этом устройстве' is ticked;
 *                           removed when the demo is opened or the student leaves; used to reopen the
 *                           cabinet automatically on later visits
 *     sw-hw-<who>-<index>   homework tick. <who> = 'demo' for the sample, else record.id; <index> = 0-based
 *                           index of the lesson in `les`. Value '1' when ticked, key removed when unticked
 *     sw-lang               site language (handled by i18n.js)
 *
 *   Code rules: see cabinetGate() below.
 *
 *   cabinetGate() -> { title, lead, codeLabel, codeHint, keep, submit, errors: { short, noCrypto, network, unknown },
 *                      demo: { title, lead, open }, codeRules }
 *     codeRules (plain data, for the logic, not shown): { minLength: 8, maxLength: 40,
 *       lookalikes: Cyrillic -> Latin map applied after upper-casing }. Normalisation: upper-case, map the
 *       look-alike Cyrillic letters to Latin, remove everything except A-Z and 0-9. If the result has fewer
 *       than 8 characters: error `short`, no request is made. Errors: `noCrypto` when the browser has no
 *       WebCrypto (needs https), `network` when cabinet.json cannot be loaded or decrypted, `unknown` when
 *       no record matches the code.
 *
 *   cabinetView() -> flat object of the view's labels; lessonsDone({ done, total }) -> 'N из M уроков' text;
 *   cabHome() -> teaser block { title, lead, items, cta: { to, label }, preview }
 *     preview = { label, heading, total, done, days: [[weekday, 'HH:MM']], lessons: [{ number, title, state }] }
 *     where the lessons are lessons 4..6 of demo() and state is 'done' for the first two, 'next' for the third.
 */
import { t } from '../i18n.js';

export const demo = () => ({
  demo: 1,
  n: t('Амина', 'Әмина'),
  p: t('Таджвид с нуля, индивидуально', 'Нөлден тәжуид, жеке'),
  total: 8,
  done: 5,
  meet: '',
  days: [
    [2, '11:00'],
    [4, '11:00'],
  ],
  note: t(
    'Мадды уже ровные, ма шаа Аллаһ. На этой неделе следим за буквой ح.',
    'Мәдтер біркелкі болды, ма шаа Аллаһ. Бұл аптада ح әрпіне мән береміз.',
  ),
  les: t(
    [
      ['Буквы и огласовки'],
      ['Махраджи', [['Откуда выходят буквы', 'h13']]],
      ['Буква қоф', [['Слова и похожие звуки', 'h31']]],
      ['Соединение букв'],
      ['Нун с сукуном', [['Карта правил', 't69']], 'Найти 5 примеров в суре аль-Аля'],
      ['Мадды', [], 'Прочитать вслух три раза и записать себя'],
      ['Калькаля'],
      ['Проверка чтения'],
    ],
    [
      ['Әріптер мен харакаттар'],
      ['Махраждар', [['Әріптер қайдан шығады', 'h13']]],
      ['Қоф әрпі', [['Сөздер мен ұқсас дыбыстар', 'h31']]],
      ['Әріптерді қосу'],
      ['Сукунды нун', [['Ережелер картасы', 't69']], 'Ағла сүресінен 5 мысал табу'],
      ['Мәдтер', [], 'Үш рет дауыстап оқып, өзіңізді жазып алу'],
      ['Қалқала'],
      ['Оқуды тексеру'],
    ],
  ),
  pass: t(
    [
      ['Освоено', 'Буквы, махраджи, чтение слов'],
      ['В работе', 'Мадды, буква ح'],
      ['Дальше', 'Калькаля, остановки'],
    ],
    [
      ['Меңгерілді', 'Әріптер, махраждар, сөз оқу'],
      ['Қазір', 'Мәдтер, ح әрпі'],
      ['Келесі', 'Қалқала, тоқтау'],
    ],
  ),
});
export const DAY = () => t(['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'], ['Жс', 'Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сн']);

export const weekdays = () =>
  t(
    ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'],
    ['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі'],
  );

export const months = () =>
  t(
    ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
    ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'],
  );

export const cabinetGate = () => ({
  title: t('Вход для учениц', 'Шәкірттерге кіру'),
  lead: t('Введите личный код, который прислала устаза.', 'Ұстаз жіберген жеке кодты енгізіңіз.'),
  codeLabel: t('Личный код', 'Жеке код'),
  codeHint: t('Латинские буквы и цифры, регистр не важен.', 'Латын әріптері мен сандар, регистр маңызды емес.'),
  keep: t('Запомнить на этом устройстве', 'Осы құрылғыда есте сақтау'),
  submit: t('Войти', 'Кіру'),
  errors: {
    short: t('Введите код полностью: в нём не меньше 8 букв и цифр.', 'Кодты толық енгізіңіз: онда кемінде 8 әріп пен сан бар.'),
    noCrypto: t(
      'Этот браузер не может открыть кабинет. Откройте сайт по ссылке https в Safari или Chrome.',
      'Бұл браузер кабинетті аша алмайды. Сайтты Safari немесе Chrome арқылы https сілтемесімен ашыңыз.',
    ),
    network: t(
      'Не получилось загрузить кабинет. Проверьте интернет и попробуйте ещё раз.',
      'Кабинет жүктелмеді. Интернетті тексеріп, қайталап көріңіз.',
    ),
    unknown: t('Такого кода нет. Проверьте буквы или напишите устазе.', 'Мұндай код жоқ. Әріптерін тексеріңіз немесе ұстазға жазыңыз.'),
  },
  demo: {
    title: t('Ещё не учитесь у нас?', 'Әлі бізде оқымайсыз ба?'),
    lead: t(
      'Посмотрите, как выглядит кабинет изнутри. Его получает каждая ученица академии.',
      'Кабинеттің ішін көріңіз. Оны академияның әр шәкірті алады.',
    ),
    open: t('Посмотреть пример', 'Үлгіні көру'),
  },
  codeRules: {
    minLength: 8,
    maxLength: 40,
    lookalikes: { А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', У: 'Y', І: 'I' },
  },
});

export const cabinetView = () => ({
  demoNote: t('Это пример кабинета: имя, расписание и уроки вымышлены.', 'Бұл кабинет үлгісі: есім, кесте және сабақтар ойдан алынған.'),
  greeting: t('Ассаляму алейкум, ', 'Ассаламу алейкум, '),
  nextLesson: t('Ближайший урок', 'Жақын сабақ'),
  astanaTime: t('по времени Астаны', 'Астана уақыты бойынша'),
  join: t('Войти на урок', 'Сабаққа кіру'),
  meetSoon: t('Здесь будет ссылка на Google Meet', 'Мұнда Google Meet сілтемесі болады'),
  monthProgress: t('Пройдено в этом месяце', 'Осы айда өтілді'),
  schedule: t('Моё расписание', 'Менің кестем'),
  teacherNote: t('От устазы', 'Ұстаздан'),
  lessons: t('Уроки и материалы', 'Сабақтар мен материалдар'),
  upNext: t('следующий', 'келесі'),
  done: t('пройден', 'өтілді'),
  homework: t('Задание: ', 'Тапсырма: '),
  passport: t('Паспорт чтения', 'Оқу паспорты'),
  closeDemo: t('Закрыть пример', 'Үлгіні жабу'),
  leave: t('Выйти', 'Шығу'),
});

export const lessonsDone = ({ done, total }) => t(`${done} из ${total} уроков`, `${total} сабақтың ${done}-і`);

export const cabHome = () => {
  const sample = demo();
  return {
    title: t('Личный кабинет <em>каждой ученицы</em>', 'Әр шәкірттің <em>жеке кабинеті</em>'),
    lead: t('Всё обучение в одном месте: с телефона, айпада или ноутбука.', 'Бүкіл оқу бір жерде: телефоннан, айпадтан немесе ноутбуктен.'),
    items: t(
      [
        'Сколько уроков пройдено и сколько осталось',
        'Личное расписание и ссылка на урок',
        'Материалы и задания к каждой теме',
        'Паспорт чтения: что освоено и что дальше',
      ],
      [
        'Қанша сабақ өтілді және қанша қалды',
        'Жеке кесте және сабаққа сілтеме',
        'Әр тақырыпқа материал мен тапсырма',
        'Оқу паспорты: не меңгерілді, әрі қарай не',
      ],
    ),
    cta: { to: 'cabinet', label: t('Посмотреть кабинет', 'Кабинетті көру') },
    preview: {
      label: t('Пример кабинета, данные вымышлены', 'Кабинет үлгісі, деректер ойдан алынған'),
      heading: t('Пройдено 5 из 8 уроков', '8 сабақтың 5-і өтілді'),
      total: 8,
      done: 5,
      days: [
        [2, '11:00'],
        [4, '11:00'],
      ],
      lessons: sample.les.slice(3, 6).map(([title], i) => ({ number: i + 4, title, state: i < 2 ? 'done' : 'next' })),
    },
  };
};
