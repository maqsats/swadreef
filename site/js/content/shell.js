/* Texts of the site shell: navigation, header and footer, page meta, closing call to action, and the small pages
   that have no file of their own. Every export is a function returning plain data in the current language.
   Route ids (the `to` keys) are the hash names without '#'.

   nav()            [{ to, label, secondary? }] main navigation in order; secondary - a lower-priority link
                    (it can be left out of a narrow bar and kept in the menu).
   tabBar()         [{ to, label }] five links of the bottom bar on small screens (icons are the designer's choice).
   header()         { logoLabel, signup: { label, to }, languages: [{ code, label }], menuOpen, menuClose } header controls;
                    logoLabel is the accessible name of the logo link, menuOpen/menuClose the accessible name of the menu button
                    when it opens / closes the menu.
   instagram()      { href, label } Instagram link of the academy.
   whatsapp()       { href, value } WhatsApp chat link of the academy; value is the phone number as text.
   footer()         { about, programs: [{ to, label }], links: [{ to, label }], signup: { label, to },
                    whatsapp: { label, value, href }, instagram: { label, value, href } }
   meta()           { homeTitle, titleSuffix, descriptionPrefix, homeDescription } for <title> and the description meta tag:
                    on the home page the title is homeTitle and the description homeDescription; on any other page the title is
                    "<page heading>" + titleSuffix and the description is descriptionPrefix + the page's introduction paragraph.
   end()            closing call to action shown at the end of most pages: { title, lead, cta: { label, to } } (plus instagram()).
   backHome()       label of the back link at the top of an inner page.
   contactPage()    { title, lead } heading of the sign-up form page.
   privacyPage()    { title, lead, items: string[] } privacy policy; the last item contains the live phone number.
   testPage()       { title, lead } heading of the level test page.
   topicsPage()     { title, lead, lettersTitle, rulesTitle } heading of the lesson examples page and its two group headings.
   topicNav()       { all, previous, next } labels of the lesson topic page: back link, previous and next topic.
   cabinetPage()    { title, lead } heading of the personal cabinet page.
   controls()       { up, closeDialog, continue } accessible name of the scroll-to-top button, close label of the picture dialog,
                    label added to the chosen time slots on the bottom bar.
   copyRequest()    { done, textareaLabel } messages after copying the sign-up text: done is followed by a link to the
                    Instagram account (the ru and kk texts end differently: ru has no colon).
   pageError()      { title, text, phone } fallback shown when a page fails to render; text is followed by a WhatsApp link with phone text.
   cabinetErrors()  { shortCode, noCrypto, loadFailed, wrongCode } error messages of the cabinet code form. */
import { t } from '../i18n.js';
import { DATA, waLink } from './site.js';
import { programs } from './programs.js';

export const nav = () => [
  { to: 'about', label: t('Об академии', 'Академия') },
  { to: 'programs', label: t('Программы', 'Бағдарламалар') },
  { to: 'test', label: t('Тест уровня', 'Деңгей тесті') },
  { to: 'method', label: t('Методика', 'Әдістеме'), secondary: true },
  { to: 'topics', label: t('Примеры уроков', 'Сабақ мысалдары'), secondary: true },
  { to: 'qamar', label: t('Приложение MyQamar', 'MyQamar қосымшасы'), secondary: true },
  { to: 'founder', label: t('Основатель', 'Негізін қалаушы') },
  { to: 'price', label: t('Стоимость', 'Құны') },
  { to: 'reviews', label: t('Отзывы', 'Пікірлер') },
  { to: 'faq', label: t('Вопросы', 'Сұрақтар'), secondary: true },
  { to: 'cabinet', label: t('Кабинет', 'Кабинет') },
];

export const header = () => ({
  logoLabel: 'Swadreef Academy',
  signup: { label: t('Записаться', 'Жазылу'), to: 'contact' },
  languages: [
    { code: 'ru', label: 'RU' },
    { code: 'kk', label: 'KZ' },
  ],
  menuOpen: t('Меню', 'Мәзір'),
  menuClose: t('Закрыть меню', 'Мәзірді жабу'),
});

export const instagram = () => ({ href: 'https://www.instagram.com/' + DATA.insta + '/', label: '@' + DATA.insta });

export const whatsapp = () => ({ href: waLink(), value: DATA.phoneText });

export const footer = () => ({
  about: t(
    'Женская академия изучения Корана и исламского образования. Астана, онлайн.',
    'Құранды және ислам білімін үйрететін әйелдер академиясы. Астана, онлайн.',
  ),
  programs: programs().map((p) => ({ to: p.id, label: p.name })),
  links: [...nav().filter((x) => x.to !== 'programs'), { to: 'privacy', label: t('Конфиденциальность', 'Құпиялылық') }].map(
    ({ to, label }) => ({
      to,
      label,
    }),
  ),
  signup: { label: t('Записаться', 'Жазылу'), to: 'contact' },
  whatsapp: { label: 'WhatsApp', value: DATA.phoneText, href: waLink() },
  instagram: { label: 'Instagram', value: '@' + DATA.insta, href: 'https://www.instagram.com/' + DATA.insta },
});

export const meta = () => ({
  homeTitle: t('Swadreef Academy — женская онлайн-академия Корана', 'Swadreef Academy — әйелдерге арналған онлайн Құран академиясы'),
  titleSuffix: ' | Swadreef Academy',
  descriptionPrefix: 'Swadreef Academy. ',
  homeDescription: t(
    'Swadreef Academy — женская академия изучения Корана. Таджвид с нуля, тасхих, индивидуальные и групповые занятия онлайн на русском и казахском.',
    'Swadreef Academy — әйелдерге арналған Құран академиясы. Нөлден тәжуид, тасхих, орыс және қазақ тілдерінде жеке және топтық онлайн сабақтар.',
  ),
});

export const end = () => ({
  title: t('Начните свой путь к осознанному чтению', 'Саналы оқуға апарар жолыңызды бастаңыз'),
  lead: t(
    'Расскажите, как вы читаете сейчас. Подберём программу и время.',
    'Қазір қалай оқитыныңызды айтыңыз. Бағдарлама мен уақытты таңдаймыз.',
  ),
  cta: { label: t('Подобрать обучение', 'Оқуды таңдау'), to: 'contact' },
});

export const backHome = () => t('На главную', 'Басты бетке');

export const contactPage = () => ({
  title: t('Подобрать обучение', 'Оқуды таңдау'),
  lead: t('Несколько вопросов, и готовая заявка уйдёт устазе в WhatsApp.', 'Бірнеше сұрақ, дайын өтінім WhatsApp арқылы ұстазға жетеді.'),
});

export const privacyPage = () => ({
  title: t('Политика конфиденциальности', 'Құпиялылық саясаты'),
  lead: t('Что происходит с вашими данными.', 'Деректеріңізге не болады.'),
  items: t(
    [
      'Сайт не сохраняет и не передаёт данные формы. Имя, контакт и ответы только подставляются в сообщение WhatsApp, которое отправляете вы сами.',
      'Мы используем эти данные, чтобы ответить вам, подобрать программу и время занятий. Третьим лицам их не передаём.',
      'Выбранный язык запоминается в вашем браузере. Программа, выбранное время и ответы теста хранятся в нём, пока открыта вкладка, чтобы вам не начинать заново. Имя и контакт не сохраняются.',
      'Переписка идёт в WhatsApp и Instagram и подчиняется правилам этих сервисов.',
      'Данные личного кабинета хранятся зашифрованными и открываются только личным кодом ученицы. Отметки о заданиях остаются в её браузере.',
      'Записи чтения слышит только устаза. Отзывы, аудио и видео публикуем только с вашего согласия.',
      'Чтобы удалить свои данные или отозвать согласие, напишите нам в WhatsApp: ' + DATA.phoneText + '.',
    ],
    [
      'Сайт форма деректерін сақтамайды және ешкімге жібермейді. Есіміңіз, байланысыңыз бен жауаптарыңыз тек өзіңіз жіберетін WhatsApp хабарламасына қойылады.',
      'Бұл деректерді сізге жауап беру, бағдарлама мен сабақ уақытын таңдау үшін қолданамыз. Үшінші тұлғаларға бермейміз.',
      'Таңдалған тіл браузеріңізде сақталады. Бағдарлама, таңдалған уақыт және тест жауаптары қайта бастамауыңыз үшін қойынды жабылғанша сақталады. Есіміңіз бен байланысыңыз сақталмайды.',
      'Хат алмасу WhatsApp пен Instagram-да, сол сервистердің ережелерімен жүреді.',
      'Жеке кабинет деректері шифрланған түрде сақталады және тек шәкірттің жеке кодымен ашылады. Тапсырма белгілері браузерінде қалады.',
      'Оқу жазбаларын тек ұстаз тыңдайды. Пікір, аудио және видеоны тек келісіміңізбен жариялаймыз.',
      'Деректеріңізді өшіру немесе келісімді қайтару үшін WhatsApp-қа жазыңыз: ' + DATA.phoneText + '.',
    ],
  ),
});

export const testPage = () => ({
  title: t('Проверьте свой уровень', 'Деңгейіңізді тексеріңіз'),
  lead: t('Два теста: для начинающих и для тех, кто уже прошёл таджвид.', 'Екі тест: жаңа бастағандарға және тәжуидті өткендерге.'),
});

export const topicsPage = () => ({
  title: t('Примеры уроков', 'Сабақ мысалдары'),
  lead: t(
    'Откройте любую тему: простое объяснение, картинка, аяты и короткий вопрос. На живом уроке мы ещё и читаем всё это вслух.',
    'Кез келген тақырыпты ашыңыз: қарапайым түсіндірме, сурет, аяттар және қысқа сұрақ. Тірі сабақта осының бәрін дауыстап оқимыз.',
  ),
  lettersTitle: t('Буквы и звуки', 'Әріптер мен дыбыстар'),
  rulesTitle: t('Правила таджвида', 'Тәжуид ережелері'),
});

export const topicNav = () => ({
  all: t('← Все примеры', '← Барлық мысалдар'),
  previous: t('Предыдущая тема', 'Алдыңғы тақырып'),
  next: t('Следующая тема', 'Келесі тақырып'),
});

export const cabinetPage = () => ({
  title: t('Личный кабинет', 'Жеке кабинет'),
  lead: t('Уроки, расписание, ссылки и материалы.', 'Сабақтар, кесте, сілтемелер және материалдар.'),
});

export const controls = () => ({
  closeDialog: t('Закрыть', 'Жабу'),
});

export const copyRequest = () => ({
  done: t('Скопировано. Вставьте текст в директ ', 'Көшірілді. Мәтінді директке қойыңыз: '),
  textareaLabel: t('Текст заявки', 'Өтінім мәтіні'),
});

export const pageError = () => ({
  title: t('Страница не открылась', 'Бет ашылмады'),
  text: t('Обновите страницу или напишите нам в WhatsApp: ', 'Бетті жаңартыңыз немесе WhatsApp-қа жазыңыз: '),
  phone: DATA.phoneText,
});

/* Added for the new shell. menu(): the full-screen menu, grouped by what the visitor is looking for;
   every link reuses a label from nav(). topLinks(): route ids shown in the wide top bar. a11y(): names of shell controls. */
const labelOf = (to) => nav().find((x) => x.to === to).label;

export const menu = () => [
  { title: t('Обучение', 'Оқу'), links: ['programs', 'price', 'method', 'topics', 'test'].map((to) => ({ to, label: labelOf(to) })) },
  { title: t('Академия', 'Академия'), links: ['about', 'founder', 'reviews', 'faq'].map((to) => ({ to, label: labelOf(to) })) },
  { title: t('Ученицам', 'Шәкірттерге'), links: ['cabinet', 'qamar'].map((to) => ({ to, label: labelOf(to) })) },
];

export const topLinks = () => ['programs', 'topics', 'test', 'price', 'about'].map((to) => ({ to, label: labelOf(to) }));

export const a11y = () => ({
  skip: t('К содержанию', 'Мазмұнға өту'),
  language: t('Язык сайта', 'Сайт тілі'),
  mainNav: t('Основные разделы', 'Негізгі бөлімдер'),
  footerNav: t('Разделы сайта', 'Сайт бөлімдері'),
  dock: t('Быстрая запись', 'Жылдам жазылу'),
  pauseStage: t('Остановить смену букв', 'Әріптердің ауысуын тоқтату'),
  playStage: t('Продолжить смену букв', 'Әріптердің ауысуын жалғастыру'),
});
