/*
 * Makhraj lesson data: the 17 articulation points, the texts of the 3D viewer and the "mods" (course modules) block.
 * The viewer itself (WebGL model, zoom, drag) is NOT here; this file only holds what it reads.
 *
 * Exports
 *   makhrajAreas() -> [{ id, name }]      five areas of the speech organs: 'oral-cavity', 'throat', 'tongue', 'lips', 'nose'.
 *                                         The viewer shows them as a row of buttons; choosing an area selects its first point.
 *   makhrajPoints() -> [{ index, area, letters, name, hint, pose }]   the 17 points in the fixed order of the old list
 *       index     0-based position (0..16). The side-view model and the front-view model are both addressed by this index.
 *                 Special case: the front view has an eighteenth pose, index 17, which is the lips point (index 15) with the
 *                 letter wau instead of ba/mim (see makhrajViewer().lipVariants).
 *       area      id from makhrajAreas()
 *       letters   Arabic letters of the point, space separated
 *       name      the place of articulation, hint a one-sentence explanation
 *       pose      numbers for the 3D side-view model (all optional; missing means the neutral default). Source image space is the
 *                 side-view picture, 1120 x 1180:
 *                   gx, gy, gz     where the marker of the point is placed (x, y on the picture, gz depth into the model)
 *                   tx, ty         shift of the tongue (right, up) in picture pixels
 *                   tc, tw         centre (x) and width of the part of the tongue that is lifted
 *                   lx, ly         shift of the lower lip;  uy  shift of the upper lip
 *   makhrajViewer() -> {
 *     loading, error,        text shown while the 3D model loads and when the front-view model cannot start (old data-ld / data-er)
 *     mouthImage, throatImage,   { img, alt, width, height } still pictures behind / beside the model (side cut of mouth, throat close-up)
 *     zoomIn, zoomOut,       aria-labels of the zoom buttons
 *     gestureHint,           note under the model about pinch / one-finger rotation
 *     views: [{ id, label, onlyForArea? }]   'side', 'front' and 'throat'; the throat close-up exists only for points of the area 'throat'
 *                            and is the default view for them
 *     lipVariants: { point, options: [{ id, letters, frontIndex? }] }   switch between ba/mim and wau at the lips point (index 15);
 *                            frontIndex is the pose index used by the front view for that option when it differs from the point index
 *     prev, next,            aria-labels of the previous / next point buttons
 *     counter,               "point N of 17" with the placeholder {n} for N (1-based)
 *     retry,                 label of the button that loads the model again after the error (added for the new viewer)
 *     source                 note under the viewer about the source of the places and about the model being simplified
 *   }
 *   mods() -> { title, lead, items: [{ title, text }], actions: [{ to, label, prefill? }] }   the six course modules block;
 *       actions link to route ids; `prefill` is the old data-pre value ('0,2') the contact page used to pre-select options
 */
import { t } from '../i18n.js';

export const makhrajAreas = () => [
  { id: 'oral-cavity', name: t('Полость рта', 'Ауыз қуысы') },
  { id: 'throat', name: t('Горло', 'Тамақ') },
  { id: 'tongue', name: t('Язык', 'Тіл') },
  { id: 'lips', name: t('Губы', 'Еріндер') },
  { id: 'nose', name: t('Нос', 'Мұрын') },
];

export const makhrajPoints = () => [
  {
    index: 0,
    area: 'oral-cavity',
    letters: 'ا و ي',
    name: t('Полость рта и горла', 'Ауыз бен тамақ қуысы'),
    hint: t('Долгие звуки. Воздух идёт свободно, ничто его не задерживает.', 'Созылыңқы дыбыстар. Ауа еркін шығады, оны ештеңе бөгемейді.'),
    pose: { gx: 600, gy: 405, gz: -40, ty: 26, tc: 600, tw: 400 },
  },
  {
    index: 1,
    area: 'throat',
    letters: 'ء ه',
    name: t('Глубина горла', 'Тамақтың түбі'),
    hint: t('Самая дальняя часть, ближе к груди: смычка и лёгкий выдох.', 'Ең алыс бөлігі, кеудеге жақын: кілт үзіліс және жеңіл дем.'),
    pose: { gx: 345, gy: 1050, gz: 0 },
  },
  {
    index: 2,
    area: 'throat',
    letters: 'ع ح',
    name: t('Середина горла', 'Тамақтың ортасы'),
    hint: t(
      'Первая звучит напряжённо и звонко, вторая мягким выдохом без хрипа.',
      'Біріншісі қысыңқы әрі ұяң, екіншісі қырылсыз жұмсақ дем.',
    ),
    pose: { gx: 300, gy: 812, gz: 0 },
  },
  {
    index: 3,
    area: 'throat',
    letters: 'غ خ',
    name: t('Верх горла', 'Тамақтың жоғарғы жағы'),
    hint: t('Часть, ближняя ко рту. Обе буквы твёрдые.', 'Ауызға жақын бөлігі. Екі әріп те жуан.'),
    pose: { gx: 352, gy: 530, tx: -14, ty: -8, tc: 380, tw: 90 },
  },
  {
    index: 4,
    area: 'tongue',
    letters: 'ق',
    name: t('Самая дальняя часть языка и мягкое нёбо', 'Тілдің ең түбі мен жұмсақ таңдай'),
    hint: t('Корень языка поднимается высоко и глубоко.', 'Тілдің түбі жоғары әрі терең көтеріледі.'),
    pose: { gx: 440, gy: 392, tx: -12, ty: -88, tc: 450, tw: 120 },
  },
  {
    index: 5,
    area: 'tongue',
    letters: 'ك',
    name: t('Чуть ближе к выходу, чем қоф', 'Қофтан сәл алдыға қарай'),
    hint: t('Язык касается нёба немного ближе ко рту.', 'Тіл таңдайға ауызға сәл жақынырақ тиеді.'),
    pose: { gx: 525, gy: 356, tx: -6, ty: -94, tc: 520, tw: 130 },
  },
  {
    index: 6,
    area: 'tongue',
    letters: 'ج ش ي',
    name: t('Середина языка и твёрдое нёбо', 'Тілдің ортасы мен қатты таңдай'),
    hint: t('Кончик языка опущен, работает середина.', 'Тілдің ұшы төмен, ортасы жұмыс істейді.'),
    pose: { gx: 655, gy: 360, ty: -104, tc: 655, tw: 165 },
  },
  {
    index: 7,
    area: 'tongue',
    letters: 'ض',
    name: t('Боковой край языка и верхние коренные зубы', 'Тілдің бүйір жиегі мен үстіңгі азу тістер'),
    hint: t(
      'Край языка прижимается сбоку, поэтому в разрезе место показано примерно.',
      'Тіл жиегі бүйірден тиеді, сондықтан кескінде орны шамамен көрсетілген.',
    ),
    pose: { gx: 745, gy: 385, ty: -84, tc: 690, tw: 210 },
  },
  {
    index: 8,
    area: 'tongue',
    letters: 'ل',
    name: t('Передние края языка и дёсны верхних зубов', 'Тілдің алдыңғы жиегі мен үстіңгі тістің қызыл иегі'),
    hint: t('От краёв до самого кончика.', 'Жиегінен ұшына дейін.'),
    pose: { gx: 846, gy: 420, ty: -128, tc: 838, tw: 112 },
  },
  {
    index: 9,
    area: 'tongue',
    letters: 'ن',
    name: t('Кончик языка и дёсны верхних резцов', 'Тілдің ұшы мен үстіңгі күрек тістің қызыл иегі'),
    hint: t('Вместе с этим звуком слышна гунна из носа.', 'Бұл дыбыспен бірге мұрыннан ғунна естіледі.'),
    pose: { gx: 888, gy: 455, tx: 6, ty: -122, tc: 872, tw: 92 },
  },
  {
    index: 10,
    area: 'tongue',
    letters: 'ر',
    name: t('Кончик языка со спинкой, чуть глубже, чем нун', 'Тілдің ұшы мен үсті, нуннан сәл тереңірек'),
    hint: t('Язык касается легко и не дрожит много раз.', 'Тіл жеңіл тиеді, көп дірілдемейді.'),
    pose: { gx: 868, gy: 436, tx: -6, ty: -130, tc: 858, tw: 88 },
  },
  {
    index: 11,
    area: 'tongue',
    letters: 'ط د ت',
    name: t('Кончик языка и корни верхних резцов', 'Тілдің ұшы мен үстіңгі күрек тістің түбі'),
    hint: t('Место одно, а звуки разные: ط самая твёрдая.', 'Орны бір, дыбысы бөлек: ط ең жуаны.'),
    pose: { gx: 896, gy: 474, tx: 12, ty: -106, tc: 876, tw: 90 },
  },
  {
    index: 12,
    area: 'tongue',
    letters: 'ص س ز',
    name: t('Кончик языка у нижних резцов', 'Тілдің ұшы төменгі күрек тістің жанында'),
    hint: t('Между зубами остаётся узкая щель, слышен свист.', 'Тіс арасында тар саңылау қалып, ысқырық естіледі.'),
    pose: { gx: 908, gy: 546, tx: 14, ty: -34, tc: 880, tw: 100 },
  },
  {
    index: 13,
    area: 'tongue',
    letters: 'ظ ذ ث',
    name: t('Кончик языка и края верхних резцов', 'Тілдің ұшы мен үстіңгі күрек тістің жиегі'),
    hint: t('Кончик языка слегка виден между зубами.', 'Тілдің ұшы тіс арасынан сәл көрінеді.'),
    pose: { gx: 934, gy: 520, tx: 50, ty: -62, tc: 884, tw: 84 },
  },
  {
    index: 14,
    area: 'lips',
    letters: 'ف',
    name: t('Нижняя губа и края верхних резцов', 'Астыңғы ерін мен үстіңгі күрек тістің жиегі'),
    hint: t('Губа касается зубов изнутри.', 'Ерін тіске ішкі жағынан тиеді.'),
    pose: { gx: 960, gy: 530, lx: -26, ly: -26 },
  },
  {
    index: 15,
    area: 'lips',
    letters: 'ب م و',
    name: t('Между губами', 'Екі еріннің арасы'),
    hint: t('На ب и م губы смыкаются, на و округляются.', 'ب мен م әріптерінде ерін жабылады, و әрпінде дөңгеленеді.'),
    pose: { gx: 1020, gy: 532, ly: -26, uy: 8 },
  },
  {
    index: 16,
    area: 'nose',
    letters: 'ن م',
    name: t('Носовая полость', 'Мұрын қуысы'),
    hint: t('Отсюда звучит гунна, носовой отзвук нун и мим.', 'Нун мен мимнің мұрыннан шығатын үні, ғунна, осы жерден естіледі.'),
    pose: { gx: 640, gy: 246, gz: -30 },
  },
];

export const makhrajViewer = () => ({
  loading: t('Загружаем 3D-модель…', '3D модель жүктелуде…'),
  error: t(
    '3D-вид спереди не открылся. Посмотрите вид сбоку или обновите страницу.',
    'Алдынан 3D көрініс ашылмады. Бүйірден қараңыз немесе бетті жаңартыңыз.',
  ),
  mouthImage: {
    img: 'mouth',
    alt: t('3D-модель полости рта, горла и носа в разрезе', 'Ауыз, тамақ және мұрын қуысының 3D моделі'),
    width: 1120,
    height: 1180,
  },
  throatImage: {
    img: 'throat',
    alt: t('Горло крупно: верх, середина и глубина с буквами', 'Тамақ жақыннан: жоғарғы жағы, ортасы және түбі, әріптерімен'),
    width: 806,
    height: 1272,
  },
  zoomIn: t('Увеличить', 'Үлкейту'),
  zoomOut: t('Уменьшить', 'Кішірейту'),
  gestureHint: t(
    'Раздвиньте два пальца, чтобы увеличить. Одним пальцем модель поворачивается. Спереди рот открыт шире, чем в речи, чтобы был виден язык.',
    'Үлкейту үшін екі саусақты ашыңыз. Бір саусақпен модель бұрылады. Алдынан көріністе тіл көрінуі үшін ауыз сөйлеудегіден кеңірек ашылған.',
  ),
  views: [
    { id: 'side', label: t('Сбоку', 'Бүйірден') },
    { id: 'front', label: t('Спереди', 'Алдынан') },
    { id: 'throat', label: t('Горло крупно', 'Тамақ жақыннан'), onlyForArea: 'throat' },
  ],
  lipVariants: {
    point: 15,
    options: [
      { id: 0, letters: 'ب م' },
      { id: 1, letters: 'و', frontIndex: 17 },
    ],
  },
  prev: t('Предыдущий махрадж', 'Алдыңғы махраж'),
  next: t('Следующий махрадж', 'Келесі махраж'),
  counter: t('Махрадж {n} из 17', '{n}-махраж, барлығы 17'),
  retry: t('Попробовать ещё раз', 'Қайталап көру'),
  source: t(
    'Места букв по «аль-Джазарийе» Ибн аль-Джазари. Модель упрощена.',
    'Әріптердің орны Ибн әл-Жазаридің «әл-Жазария» еңбегі бойынша. Модель ықшамдалған.',
  ),
});

export const mods = () => ({
  title: t('Из чего состоит курс таджвида', 'Тәжуид курсы неден тұрады'),
  lead: t('Шесть модулей. Каждый опирается на предыдущий.', 'Алты модуль. Әрқайсысы алдыңғысына сүйенеді.'),
  items: [
    {
      title: t('Знакомство с Кораном', 'Құранмен танысу'),
      text: t(
        'Ценность чтения, адаб и намерение: ради чего мы открываем Книгу Аллаһа.',
        'Оқудың қадірі, әдеп және ниет: Аллаһтың Кітабын не үшін ашамыз.',
      ),
    },
    {
      title: t('Алфавит и строение языка', 'Әліпби және тіл құрылымы'),
      text: t(
        '28 букв, их форма в начале, середине и конце слова, огласовки.',
        '28 әріп, олардың сөз басындағы, ортасындағы және соңындағы түрі, харакаттар.',
      ),
    },
    {
      title: t('Махраджи', 'Махраждар'),
      text: t(
        '17 мест, откуда рождаются звуки. Учим на 3D-модели и на слух.',
        'Дыбыс шығатын 17 орын. 3D модельден және есту арқылы үйренеміз.',
      ),
    },
    {
      title: t('Буквы на практике', 'Әріптерді тәжірибеде үйрену'),
      text: t(
        'Слоги, слова и похожие звуки. Читаем вслух на каждом уроке.',
        'Буындар, сөздер және ұқсас дыбыстар. Әр сабақта дауыстап оқимыз.',
      ),
    },
    {
      title: t('Правила таджвида', 'Тәжуид ережелері'),
      text: t(
        'Нун и мим с сукуном, мадды, калькаля, остановки. Сразу на аятах.',
        'Сукунды нун мен мим, мәдтер, қалқала, тоқтау. Бірден аяттарда.',
      ),
    },
    {
      title: t('Закрепление', 'Бекіту'),
      text: t(
        'Чтение сур и страниц мусхафа, разбор ошибок и итоговая проверка.',
        'Сүрелер мен мұсхаф беттерін оқу, қателерді талдау және қорытынды тексеру.',
      ),
    },
  ],
  actions: [
    { to: 'topics', label: t('Попробовать тему', 'Тақырыпты көру') },
    { to: 'contact', label: t('Записаться на курс', 'Курсқа жазылу'), prefill: '0,2' },
  ],
});
