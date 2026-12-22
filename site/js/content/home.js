/* Texts of the home page (everything the home page owns; shared blocks live in their own files). Every export is a function.

   hero()      { image: { img, imgWide, alt, width, height }, eyebrow, title, tags: string[], primary: { label, to }, secondary: { label, to },
               facts: [{ value, label }] (three trust facts), scrollHint }
               image - background photo, imgWide is its wide-screen variant; title contains <em>; tags - the two first programme names
               followed by "individual" and "in a group".
   route()     "С чего начнём?" chooser: { title, items: [{ to, ar?, symbol?, title, text }] }
               to - route id; ar - an Arabic letter, symbol - a plain character, shown as the item mark.
   founderCard() short founder summary: { name, role, facts: string[], cta: { label, to } }
   teachingCard() "Как мы учим": { title, items: string[], languagesLabel, languages: string[] }
   hadith()    { ar, lead, text, source } - lead holds an inline <span lang="ar">.
   sections()  { programs: { title, lead } } headings of sections that exist only on the home page. */
import { t } from '../i18n.js';
import { programs } from './programs.js';

export const hero = () => ({
  eyebrow: t('Женская онлайн-академия', 'Әйелдер онлайн академиясы'),
  title: t('Научитесь читать Коран <em>правильно</em> и осознанно', 'Құранды <em>дұрыс</em> әрі саналы оқуды үйреніңіз'),
  tags: [
    ...programs()
      .slice(0, 2)
      .map((p) => p.name),
    t('Индивидуально', 'Жеке'),
    t('В группе', 'Топпен'),
  ],
  primary: { label: t('Подобрать обучение', 'Оқуды таңдау'), to: 'contact' },
  secondary: { label: t('Пройти тест уровня', 'Деңгей тестін өту'), to: 'test' },
  facts: [
    { value: '300+', label: t('учениц обучила основатель', 'шәкірт білім алды') },
    { value: t('с 2023', '2023-тен'), label: t('года преподаём Коран', 'бері Құран үйретеміз') },
    { value: 'RU · KZ', label: t('занятия на двух языках', 'екі тілде сабақ') },
  ],
  scrollHint: t('Листайте вниз', 'Төмен парақтаңыз'),
});

export const route = () => ({
  title: t('С чего начнём?', 'Неден бастаймыз?'),
  items: [
    {
      to: 'tajweed',
      ar: 'أ',
      title: t('Начинаю с нуля', 'Нөлден бастаймын'),
      text: t('Таджвид от первой буквы', 'Тәжуид алғашқы әріптен'),
    },
    {
      to: 'tasheeh',
      ar: 'ق',
      title: t('Читаю, но с ошибками', 'Оқимын, бірақ қатемен'),
      text: t('Тасхих: исправим чтение', 'Тасхих: оқуды түзетеміз'),
    },
    {
      to: 'test',
      symbol: '?',
      title: t('Не знаю свой уровень', 'Деңгейімді білмеймін'),
      text: t('Тест за три минуты', 'Үш минуттық тест'),
    },
    {
      to: 'price',
      symbol: '₸',
      title: t('Хочу узнать цены', 'Бағасын білгім келеді'),
      text: t('Все форматы сразу', 'Барлық формат бірден'),
    },
  ],
});

export const teachingCard = () => ({
  title: t('Как мы учим', 'Қалай оқытамыз'),
  items: t(
    ['Живой видеосозвон, не записанный курс', 'Вы читаете вслух, устаза поправляет сразу', 'Правило сразу находим в аятах'],
    ['Тікелей бейнеқоңырау, жазылған курс емес', 'Сіз дауыстап оқисыз, ұстаз бірден түзетеді', 'Ережені бірден аяттан табамыз'],
  ),
  languagesLabel: t('Языки занятий', 'Сабақ тілдері'),
  languages: ['Русский', 'Қазақша'],
});

export const hadith = () => ({
  ar: 'خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ',
  lead: t('Пророк <span lang="ar">ﷺ</span> сказал:', 'Пайғамбар <span lang="ar">ﷺ</span> айтты:'),
  text: t('«Лучший из вас тот, кто изучает Коран и обучает ему»', '«Сендердің ең жақсыларың — Құранды үйреніп, оны өзгеге үйреткендерің»'),
  source: t('Сахих аль-Бухари, 5027', 'Сахих әл-Бұхари, 5027'),
});

export const sections = () => ({
  programs: {
    title: t('Программы обучения', 'Оқу бағдарламалары'),
    lead: t('Четыре пути, у каждого свой результат.', 'Төрт жол, әрқайсысының өз нәтижесі бар.'),
  },
});
