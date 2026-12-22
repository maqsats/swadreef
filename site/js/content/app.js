/*
 * MyQamar app: the teaser section, the app page and the mushaf page viewer. Content only, no markup.
 *
 * Exports (all functions, language resolved at call time):
 *
 *   qamar() -> teaser section shown on other pages
 *     { logo: image, name, title, lead, features: [string], cta: { to, label }, stores: { appStore, googlePlay } }
 *     title contains <em>. `mushaf()` is displayed beside it.
 *
 *   qamarPage() -> the full app page ('qamar' route)
 *     {
 *       title, lead,                                  page heading
 *       logo: image, name,                            app logo and name, shown beside the reading text
 *       reading:    { title, lead, features: [string] },       next to the mushaf viewer
 *       learning:   { title, lead, features: [string], image }, image = phone screenshot
 *       screenshots:{ title, items: [image] },                 phone screenshots, in order
 *       worship:    { title, features: [{ title, text }], note, stores: { appStore, googlePlay, web } }
 *     }
 *
 *   qamarStores() -> { appStore, googlePlay, web }  each { label, href }
 *
 *   mushaf() -> the page viewer
 *     {
 *       pages: [ { number, surahs, title, image, fullImage, openLabel } ],
 *         number     mushaf page number (pages 1, 603, 604 exist, in this order; swipe/scroll sideways)
 *         surahs     names of the surahs on that page
 *         title      'Страница N' / 'N-бет'
 *         image      { img, alt, width, height } thumbnail in the strip, img key is 'p' + number
 *         fullImage  { img, alt, width, height } same picture in the full-screen view (alt is shorter)
 *         openLabel  aria-label of the button that opens the page full screen
 *       labels: { strip, hint, next, prev, close, zoomIn, zoomOut },
 *         strip   aria-label of the scrollable strip; hint  help line under it
 *         next/prev  aria-labels of the arrows: 'next' goes to the following mushaf page (the arrows are
 *                    mirrored because the mushaf is read right to left); close  closes the full-screen view
 *       full: { label, href }   link to the whole mushaf inside the app (href = DATA.qamar)
 *     }
 *   Behaviour kept from v1: full-screen view zooms up to 4x (buttons step 1.5x), swiping sideways at 1x
 *   changes the page when the swipe is longer than 70px.
 *
 * Image objects are { img: file name without extension, alt, width, height }.
 * Store links are exact: App Store https://apps.apple.com/app/id6840906235,
 * Google Play https://play.google.com/store/apps/details?id=com.qamar.mobile.
 */
import { t } from '../i18n.js';
import { DATA } from './site.js';

const APP_STORE = 'https://apps.apple.com/app/id6840906235';
const GOOGLE_PLAY = 'https://play.google.com/store/apps/details?id=com.qamar.mobile';

const logo = () => ({ img: 'q-logo', alt: '', width: 56, height: 56 });

const phone = (img, alt) => ({ img, alt, width: 702, height: 1557 });

export const qamarStores = () => ({
  appStore: { label: 'App Store', href: APP_STORE },
  googlePlay: { label: 'Google Play', href: GOOGLE_PLAY },
  web: { label: t('Открыть в браузере', 'Браузерде ашу'), href: DATA.qamar },
});

const MUSHAF_PAGES = [
  { number: 1, height: 1564 },
  { number: 603, height: 1966 },
  { number: 604, height: 1966 },
];

const mushafSurahs = () =>
  t(
    ['Аль-Фатиха', 'Аль-Кафирун, ан-Наср, аль-Масад', 'Аль-Ихляс, аль-Фаляк, ан-Нас'],
    ['Фатиха', 'Кафирун, Наср, Мәсад', 'Ықылас, Фалақ, Нас'],
  );

export const mushaf = () => ({
  pages: MUSHAF_PAGES.map(({ number, height }, i) => ({
    number,
    surahs: mushafSurahs()[i],
    title: t('Страница ' + number, number + '-бет'),
    image: {
      img: 'p' + number,
      alt: `${t('Страница', 'Бет')} ${number}, ${t('мусхаф в MyQamar', 'MyQamar мұсхафы')}`,
      width: 1080,
      height,
    },
    fullImage: { img: 'p' + number, alt: `${t('Страница', 'Бет')} ${number}`, width: 1080, height },
    openLabel: `${t('Открыть на весь экран, страница', 'Толық экранда ашу, бет')} ${number}`,
  })),
  labels: {
    strip: t('Страницы мусхафа, листайте вбок', 'Мұсхаф беттері, бүйірге парақтаңыз'),
    hint: t(
      'Листайте вбок. Нажмите на страницу, чтобы открыть её на весь экран и увеличить.',
      'Бүйірге парақтаңыз. Толық экранда ашып үлкейту үшін бетті басыңыз.',
    ),
    next: t('Следующая страница', 'Келесі бет'),
    prev: t('Предыдущая страница', 'Алдыңғы бет'),
    close: t('Закрыть', 'Жабу'),
    zoomIn: t('Увеличить', 'Үлкейту'),
    zoomOut: t('Уменьшить', 'Кішірейту'),
  },
  full: { label: t('Весь мусхаф в MyQamar', 'MyQamar-дағы толық мұсхаф'), href: DATA.qamar },
});

export const qamar = () => {
  const { appStore, googlePlay } = qamarStores();
  return {
    logo: logo(),
    name: 'MyQamar',
    title: t('Читайте Коран каждый день <em>с MyQamar</em>', 'Құранды күн сайын <em>MyQamar-мен</em> оқыңыз'),
    lead: t(
      'Приложение MyQamar создаёт команда Qamar, и Баян устаза в её составе. Между уроками в нём удобно читать мусхаф, слушать кари и повторять таджвид. Это отдельный проект: уроки академии проходят на созвоне.',
      'MyQamar қосымшасын Qamar командасы жасайды, Баян ұстаз да сол команданың құрамында. Сабақ арасында мұсхаф оқуға, қариды тыңдауға және тәжуидті қайталауға ыңғайлы. Бұл бөлек жоба: академия сабақтары бейнеқоңырауда өтеді.',
    ),
    features: t(
      [
        'Мусхаф с цветной подсветкой таджвида',
        'Аудио, за которым следует подсветка аята',
        'Обучение от алифбы до правил таджвида',
        'Бесплатно и без рекламы',
      ],
      [
        'Тәжуид түспен белгіленген мұсхаф',
        'Аят белгіленіп отыратын аудио',
        'Әліпбиден тәжуид ережелеріне дейін оқыту',
        'Тегін әрі жарнамасыз',
      ],
    ),
    cta: { to: 'qamar', label: t('Посмотреть возможности', 'Мүмкіндіктерін көру') },
    stores: { appStore, googlePlay },
  };
};

export const qamarPage = () => ({
  title: 'MyQamar',
  lead: t(
    'Приложение для ежедневного чтения Корана, изучения таджвида и намаза. Его создаёт команда Qamar, и Баян устаза в её составе.',
    'Күнделікті Құран оқуға, тәжуид пен намазды үйренуге арналған қосымша. Оны Qamar командасы жасайды, Баян ұстаз да сол команданың құрамында.',
  ),
  logo: logo(),
  name: 'MyQamar',
  reading: {
    title: t('Чтение Корана', 'Құран оқу'),
    lead: t(
      'Открываете страницу и просто читаете. Всё остальное приложение берёт на себя.',
      'Бетті ашып, оқи бересіз. Қалғанын қосымша өзі реттейді.',
    ),
    features: t(
      [
        'Весь мусхаф постранично, с ровными строками, светлая и ночная тема',
        'Цвет показывает, где какое правило таджвида',
        'Подсветка идёт по аяту вслед за голосом кари',
        'Чтение с наставником: слово, его звучание, значение и грамматика',
        'Перевод и транслитерация, когда нужны',
        'Закладки и переход к любой суре или странице',
        'Работает без интернета',
      ],
      [
        'Бет-бетімен толық мұсхаф, жолдары тегіс, жарық және түнгі режим',
        'Түс қай жерде қай тәжуид ережесі екенін көрсетеді',
        'Белгі қаридың дауысымен бірге аят бойымен жүреді',
        'Тәлімгермен оқу: сөз, оның дыбысталуы, мағынасы және грамматикасы',
        'Қажет болса, аударма мен транслитерация',
        'Бетбелгі және кез келген сүреге не бетке өту',
        'Интернетсіз жұмыс істейді',
      ],
    ),
  },
  learning: {
    title: t('Изучение таджвида', 'Тәжуидті үйрену'),
    lead: t(
      'Раздел «Учитель Корана» ведёт от первой буквы к чтению и правилам. Хорошая практика между уроками.',
      '«Құран ұстазы» бөлімі алғашқы әріптен оқуға және ережелерге жеткізеді. Сабақ арасындағы жақсы жаттығу.',
    ),
    features: t(
      [
        '28 букв: как пишутся в начале, середине и конце слова',
        'Огласовки и сукун сразу с упражнениями',
        'Чтение слогов, затем правила таджвида',
        'У каждой буквы показан её махрадж',
        'Арабская грамматика и карточки слов',
      ],
      [
        '28 әріп: сөз басында, ортасында және соңында қалай жазылады',
        'Харакаттар мен сукун бірден жаттығумен',
        'Буын оқу, кейін тәжуид ережелері',
        'Әр әріптің махражы көрсетілген',
        'Араб грамматикасы және сөз карточкалары',
      ],
    ),
    image: phone('q-teach', t('Раздел «Учитель Корана» в приложении MyQamar', 'MyQamar қосымшасындағы «Құран ұстазы» бөлімі')),
  },
  screenshots: {
    title: t('Посмотрите изнутри', 'Ішін көріңіз'),
    items: [
      ['q-night', t('Страница мусхафа в ночной теме', 'Түнгі режимдегі мұсхаф беті')],
      ['q-audio', t('Чтение суры «Ясин» с аудио', '«Ясин» сүресін аудиомен оқу')],
      ['q-namaz', t('Намаз шаг за шагом с 3D-фигурой', '3D-фигурамен намазды қадамдап үйрену')],
      ['q-khatm', t('Общий хатым с семьёй', 'Отбасымен ортақ хатым')],
    ].map(([img, alt]) => ({ img, alt, width: 721, height: 1565 })),
  },
  worship: {
    title: t('И всё для поклонения рядом', 'Құлшылыққа керектің бәрі қасыңызда'),
    features: t(
      [
        ['Время намаза', 'Отсчёт до следующего намаза, напоминания, кибла.'],
        ['Намаз в 3D', 'Каждое положение по шагам, по ханафитскому мазхабу.'],
        ['Общий хатым', 'Разделите Коран с семьёй и подругами по коду.'],
        ['Зикр и 99 имён', 'Счётчик, который помнит ваши цели.'],
        ['Рамадан и каза', 'Учёт поста, таравиха и пропущенных намазов.'],
        ['Виджеты', 'Намаз, аят дня и зикр на экране телефона.'],
      ],
      [
        ['Намаз уақыты', 'Келесі намазға дейінгі санақ, еске салу, құбыла.'],
        ['3D намаз', 'Әр қалып қадам бойынша, ханафи мәзһабымен.'],
        ['Ортақ хатым', 'Құранды отбасыңызбен, құрбыларыңызбен код арқылы бөлісіңіз.'],
        ['Зікір және 99 есім', 'Мақсатыңызды есте сақтайтын санауыш.'],
        ['Рамазан және қаза', 'Ораза, тарауих және қаза намаз есебі.'],
        ['Виджеттер', 'Намаз, күн аяты және зікір телефон экранында.'],
      ],
    ).map(([title, text]) => ({ title, text })),
    note: t(
      'Приложение бесплатное, без рекламы, есть русский и казахский языки.',
      'Қосымша тегін, жарнамасыз, орыс және қазақ тілдері бар.',
    ),
    stores: qamarStores(),
  },
});
