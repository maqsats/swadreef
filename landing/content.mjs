/*
 * Everything the landing page says, in one object per language.
 *
 * Academy facts (prices, phone, free time slots, reviews, programmes, FAQ, the enrolment form) are imported from the
 * full site's content in ../site/js/content, so both products always show the same numbers. Texts that exist only on
 * the landing are written here as t('русский', 'қазақша') pairs.
 *
 * page(lang) returns plain data; build.mjs turns it into HTML.
 */
import { setLang, t } from '../site/js/i18n.js';
import { DATA, waLink } from '../site/js/content/site.js';
import { DAY } from '../site/js/content/cabinet.js';
import { hero, teachingCard, hadith } from '../site/js/content/home.js';
import { know, inside } from '../site/js/content/practice.js';
import { lessonsBlock } from '../site/js/content/lessons.js';
import { programs } from '../site/js/content/programs.js';
import { prices, paymentRules } from '../site/js/content/pricing.js';
import { faq } from '../site/js/content/faq.js';
import { reviewsHome } from '../site/js/content/reviews.js';
import { end, footer, meta } from '../site/js/content/shell.js';
import {
  enrollForm,
  enrollPrice,
  enrollResult,
  formatOptions,
  groupTime,
  languageOptions,
  programOptions,
  timePicker,
  weekdaysFull,
} from '../site/js/content/enroll.js';

/* The public address of the landing. Canonical links, language alternates and the link preview are built from it.
   SITE_URL in the environment overrides it, for a copy served from another address (GitHub Pages does this). */
export const SITE_URL = (process.env.SITE_URL || 'https://swadreef.com').replace(/\/*$/, '/');

/* Monday first, the way the week is shown in Kazakhstan */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

const founder = () => ({
  name: 'Баян Бейсенбекова',
  role: t(
    'Дипломированный исламовед, преподаватель Корана, основатель академии',
    'Дипломды исламтанушы, Құран ұстазы, академияның негізін қалаушы',
  ),
  facts: t(
    ['Окончила университет «Нур-Мубарак» по исламоведению', 'Преподаёт Коран с 2023 года', 'Обучила более 300 учениц'],
    ['«Нұр-Мүбарак» университетін исламтану бойынша аяқтаған', '2023 жылдан бері Құран үйретеді', '300-ден астам шәкіртке білім берді'],
  ),
});

const nav = () => [
  { href: '#programs', label: t('Программы', 'Бағдарламалар') },
  { href: '#how', label: t('Как проходит урок', 'Сабақ қалай өтеді') },
  { href: '#price', label: t('Стоимость', 'Құны') },
  { href: '#reviews', label: t('Отзывы', 'Пікірлер') },
  { href: '#faq', label: t('Вопросы', 'Сұрақтар') },
];

const ui = () => ({
  skip: t('К содержанию', 'Мазмұнға өту'),
  sections: t('Разделы сайта', 'Сайт бөлімдері'),
  language: t('Язык сайта', 'Сайт тілі'),
  menuOpen: t('Меню', 'Мәзір'),
  menuClose: t('Закрыть меню', 'Мәзірді жабу'),
  signup: t('Записаться', 'Жазылу'),
  whatsapp: t('Написать в WhatsApp', 'WhatsApp-қа жазу'),
  instagram: t('Instagram академии', 'Академия Instagram-ы'),
  home: t('На главную', 'Басты бетке'),
  privacy: t('Конфиденциальность', 'Құпиялылық'),
  contacts: t('Контакты', 'Байланыс'),
  reviewsScroll: t('Отзывы, листайте вбок', 'Пікірлер, бүйірге парақтаңыз'),
  prev: t('Предыдущий отзыв', 'Алдыңғы пікір'),
  next: t('Следующий отзыв', 'Келесі пікір'),
  otherTime: t('Или напишите своё время', 'Немесе өз уақытыңызды жазыңыз'),
  copied: t(
    'Текст заявки скопирован. Отправьте его в Instagram или по телефону.',
    'Өтінім мәтіні көшірілді. Оны Instagram-ға немесе телефонға жіберіңіз.',
  ),
  copyFailed: t(
    'Не получилось скопировать. Выделите текст ниже и скопируйте вручную.',
    'Көшіру мүмкін болмады. Төмендегі мәтінді белгілеп, өзіңіз көшіріңіз.',
  ),
  messageLabel: t('Текст заявки', 'Өтінім мәтіні'),
});

const sections = () => ({
  you: { eyebrow: t('Знакомо?', 'Таныс па?') },
  programs: {
    eyebrow: t('Программы', 'Бағдарламалар'),
    title: t('Четыре пути <em>к уверенному чтению</em>', 'Сенімді оқуға апаратын <em>төрт жол</em>'),
    lead: t(
      'Выберите то, что похоже на вас. Если сомневаетесь, поможем определиться.',
      'Өзіңізге жақынын таңдаңыз. Күмәндансаңыз, көмектесеміз.',
    ),
  },
  how: { eyebrow: t('Как проходит урок', 'Сабақ қалай өтеді') },
  price: { eyebrow: t('Стоимость', 'Құны') },
  reviews: { eyebrow: t('Отзывы', 'Пікірлер') },
  faq: {
    eyebrow: t('Вопросы', 'Сұрақтар'),
    title: t('Частые вопросы', 'Жиі қойылатын сұрақтар'),
    lead: t('Не нашли свой? Напишите нам в WhatsApp.', 'Өз сұрағыңызды таппадыңыз ба? WhatsApp-қа жазыңыз.'),
    cta: t('Задать вопрос', 'Сұрақ қою'),
  },
  signup: {
    eyebrow: t('Запись', 'Жазылу'),
    title: t('Подберём <em>обучение</em> за минуту', 'Оқуды <em>бір минутта</em> таңдаймыз'),
    lead: t('Несколько вопросов, и готовая заявка уйдёт устазе в WhatsApp.', 'Бірнеше сұрақ, дайын өтінім WhatsApp арқылы ұстазға жетеді.'),
  },
});

const privacy = () => ({
  title: t('Политика конфиденциальности', 'Құпиялылық саясаты'),
  lead: t('Что происходит с вашими данными.', 'Деректеріңізге не болады.'),
  items: t(
    [
      'Сайт не сохраняет и не передаёт данные формы. Имя, контакт и ответы только подставляются в сообщение WhatsApp, которое отправляете вы сами.',
      'Мы используем эти данные, чтобы ответить вам, подобрать программу и время занятий. Третьим лицам их не передаём.',
      'Сайт не ставит cookie и не ведёт аналитику.',
      'Переписка идёт в WhatsApp и Instagram и подчиняется правилам этих сервисов.',
      'Записи чтения слышит только устаза. Отзывы, аудио и видео публикуем только с вашего согласия.',
      'Чтобы удалить свои данные или отозвать согласие, напишите нам в WhatsApp: ' + DATA.phoneText + '.',
    ],
    [
      'Сайт форма деректерін сақтамайды және ешкімге жібермейді. Есіміңіз, байланысыңыз бен жауаптарыңыз тек өзіңіз жіберетін WhatsApp хабарламасына қойылады.',
      'Бұл деректерді сізге жауап беру, бағдарлама мен сабақ уақытын таңдау үшін қолданамыз. Үшінші тұлғаларға бермейміз.',
      'Сайт cookie орнатпайды және аналитика жүргізбейді.',
      'Хат алмасу WhatsApp пен Instagram-да, сол сервистердің ережелерімен жүреді.',
      'Оқу жазбаларын тек ұстаз тыңдайды. Пікір, аудио және видеоны тек келісіміңізбен жариялаймыз.',
      'Деректеріңізді өшіру немесе келісімді қайтару үшін WhatsApp-қа жазыңыз: ' + DATA.phoneText + '.',
    ],
  ),
});

/* Short reviews for the strip. A review written in Kazakh has no Russian version, so the Russian page leaves it out. */
const reviews = (lang) =>
  DATA.reviews
    .filter((r) => r.h && (lang === 'kk' || r.l !== 'kk'))
    .map((r) => ({
      name: r.n,
      role: lang === 'kk' ? r.kk : r.ru,
      text: lang === 'kk' ? r.hk || r.h : r.h,
      lang: r.l === 'kk' ? 'kk' : lang,
    }));

/* How the study goes, step by step (the academy's own wording) */
const learning = () => ({
  title: t('Как проходит обучение', 'Оқу қалай өтеді'),
  steps: [
    {
      title: t('Формат занятий', 'Сабақ форматы'),
      text: t(
        'Обучение проходит индивидуально (1:1) или в небольших группах - в зависимости от выбранного тарифа. Занятия проводятся два раза в неделю.',
        'Оқу таңдалған тарифке қарай жеке (1:1) немесе шағын топта өтеді. Сабақтар аптасына екі рет болады.',
      ),
    },
    {
      title: t('Домашние задания', 'Үй тапсырмалары'),
      text: t(
        'После каждого урока вы получаете небольшое задание для закрепления и повторения пройденного материала.',
        'Әр сабақтан кейін өткен материалды бекітіп, қайталауға арналған шағын тапсырма аласыз.',
      ),
    },
    {
      title: t('Дополнительные материалы', 'Қосымша материалдар'),
      text: t(
        'Вы получаете учебные файлы, конспекты и схемы по таджвиду, а также полезные материалы для укрепления имана, знакомства с кораническими науками и осознания ценности изучения Корана.',
        'Тәжуид бойынша оқу файлдарын, конспектілер мен сызбаларды, сондай-ақ иманды нығайтуға, Құран ғылымдарымен танысуға және Құран үйренудің қадірін түсінуге арналған пайдалы материалдар аласыз.',
      ),
    },
    {
      title: t('Практика и обратная связь', 'Тәжірибе және кері байланыс'),
      text: t(
        'Вы выполняете задания, отправляете записи своего чтения, а устаза разбирает ошибки, отмечает успехи и даёт рекомендации.',
        'Тапсырмаларды орындап, оқуыңыздың жазбасын жібересіз, ал ұстаз қателерді талдап, жетістіктерді белгілеп, кеңес береді.',
      ),
    },
    {
      title: t('Отслеживание прогресса', 'Ілгерілеуді бақылау'),
      text: t(
        'Вы постепенно совершенствуете чтение, закрепляете знания и видите свои результаты.',
        'Оқуыңызды біртіндеп жетілдіріп, біліміңізді бекітесіз және нәтижеңізді көресіз.',
      ),
    },
  ],
});

/* The first lesson is a trial at half price. The 8-lesson card already shows the regular 10 000 per lesson. */
const TRIAL = '5 000 ₸';
const landingPrices = () => {
  const p = prices();
  const [single, ...rest] = p.cards;
  const trial = {
    ...single,
    title: t('Пробный урок', 'Сынақ сабағы'),
    amount: TRIAL,
    was: DATA.lesson,
    wasLabel: t('Обычная цена', 'Әдеттегі бағасы'),
    nowLabel: t('Цена пробного урока', 'Сынақ сабағының бағасы'),
    per: t('первое занятие, 50 минут', 'алғашқы сабақ, 50 минут'),
    items: t(
      ['Один на один с устазой', 'Определим ваш уровень', 'Подскажем программу и время'],
      ['Ұстазбен жеке', 'Деңгейіңізді анықтаймыз', 'Бағдарлама мен уақытты ұсынамыз'],
    ),
    cta: { ...single.cta, label: t('Записаться на пробный', 'Сынақ сабағына жазылу') },
  };
  return { ...p, cards: [trial, ...rest] };
};

/* What the browser needs to compose the WhatsApp request; landing.js reads it from a JSON island. */
const enrollData = (lang, names) => ({
  phone: DATA.phone,
  greeting: t('Ассаляму алейкум! Хочу записаться в Swadreef Academy.', 'Ассаламу алейкум! Swadreef Academy-ге жазылғым келеді.'),
  labels: {
    name: t('Имя: ', 'Есімім: '),
    program: t('Программа: ', 'Бағдарлама: '),
    format: t('Формат: ', 'Формат: '),
    language: t('Язык занятий: ', 'Сабақ тілі: '),
    contact: t('Контакт: ', 'Байланыс: '),
    time: t('Удобное время: ', 'Ыңғайлы уақыт: '),
  },
  options: { program: programOptions(names), format: formatOptions(), language: languageOptions() },
  days: DAY(),
  /* individual: both the single lesson and the 8-lesson month, so the price never looks higher than it is */
  prices: [
    t(
      `Пробный урок ${TRIAL}, дальше ${DATA.lesson} за урок или ${DATA.month} за 8 уроков в месяц`,
      `Сынақ сабағы ${TRIAL}, кейін сабағы ${DATA.lesson} немесе айына 8 сабақ, ${DATA.month}`,
    ),
    enrollPrice(1),
    enrollPrice(2),
  ],
  timeEmpty: enrollResult().recap.timeEmpty,
  replaced: t('Можно выбрать два времени, поэтому {slot} убрали.', 'Екі уақыт таңдауға болады, сондықтан {slot} алынды.'),
  replacedDay: t('В один день - одно время, поэтому {slot} убрали.', 'Бір күнге бір уақыт, сондықтан {slot} алынды.'),
  defaultLanguage: lang === 'kk' ? 1 : 0,
});

export const page = (lang) => {
  setLang(lang);
  const progs = programs();
  const names = progs.slice(0, 2).map((p) => p.name);
  const form = enrollForm();
  return {
    lang,
    meta: { ...meta(), url: SITE_URL + (lang === 'kk' ? 'kk/' : ''), locale: lang === 'kk' ? 'kk_KZ' : 'ru_RU' },
    ui: ui(),
    nav: nav(),
    sections: sections(),
    whatsapp: { href: waLink(), phone: DATA.phoneText },
    instagram: { href: 'https://www.instagram.com/' + DATA.insta + '/', handle: '@' + DATA.insta },
    hero: hero(),
    founder: founder(),
    teaching: teachingCard(),
    know: know(),
    programs: progs.map((p) => ({ ...p, get: p.get.slice(0, 3) })),
    lessons: lessonsBlock(),
    week: learning(),
    assignment: inside().assignment,
    hadith: hadith(),
    prices: landingPrices(),
    payment: paymentRules(),
    reviewsHead: reviewsHome(),
    reviews: reviews(lang),
    faq: faq(),
    form: {
      ...form,
      options: { program: programOptions(names), format: formatOptions(), language: languageOptions() },
      picker: timePicker(),
      group: groupTime(),
      result: enrollResult(),
      weekdays: weekdaysFull(),
      days: DAY(),
      free: WEEK.filter((d) => DATA.free[d]?.length).map((d) => ({ day: d, times: DATA.free[d] })),
      price: enrollPrice(2),
    },
    enroll: enrollData(lang, names),
    end: end(),
    footer: footer(),
    privacy: privacy(),
  };
};
