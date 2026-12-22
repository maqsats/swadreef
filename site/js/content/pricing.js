/* Texts of the pricing page and the price blocks. Every export is a function. Prices come live from DATA (site.js).

   pricePage()     { title, lead } page heading and introduction.
   prices()        { title, lead, cards: [{ title, amount, per, items: string[], cta: { label, to, prefill: { program, format } } }] }
                   three cards in order: one individual lesson, 8 individual lessons, group. amount is a DATA price string;
                   the last item of the group card is DATA.schedule when it is filled in, otherwise a fallback sentence.
                   prefill - indexes the contact form is pre-set to (program 2 "help me choose"; format 0 individual, 1 group).
   paymentRules()  { title, items: string[] } payment and reschedule rules.
   giftMessage()   WhatsApp message text for ordering a gift certificate.
   gift()          { title, lead, images: [{ img, alt, width, height }], cta: { label, href, message } } href opens WhatsApp with the message. */
import { t } from '../i18n.js';
import { DATA, waLink } from './site.js';

export const pricePage = () => ({
  title: t('Стоимость обучения', 'Оқу құны'),
  lead: t(
    'Цены открыты. Выберите то, в чём вам легче сохранять постоянство.',
    'Бағалар ашық. Тұрақтылықты сақтау оңай болатынын таңдаңыз.',
  ),
});

export const prices = () => ({
  title: t('Стоимость обучения', 'Оқу құны'),
  lead: t(
    'В обучение входят занятия, домашние задания, разбор ошибок и паспорт чтения.',
    'Оқуға сабақтар, үй тапсырмалары, қателерді талдау және оқу паспорты кіреді.',
  ),
  cards: [
    {
      title: t('Один индивидуальный урок', 'Бір жеке сабақ'),
      amount: DATA.lesson,
      per: t('за урок, 50 минут', 'бір сабақ, 50 минут'),
      items: t(
        ['Один на один с устазой', 'Разбор вашего чтения', 'Задание после урока'],
        ['Ұстазбен жеке', 'Оқуыңызды талдау', 'Сабақтан кейінгі тапсырма'],
      ),
      cta: { label: t('Записаться на урок', 'Сабаққа жазылу'), to: 'contact', prefill: { program: 2, format: 0 } },
    },
    {
      title: t('8 индивидуальных уроков', '8 жеке сабақ'),
      amount: DATA.month,
      per: t(`на месяц, ${DATA.lesson} за урок`, `бір айға, бір сабақ ${DATA.lesson}`),
      items: t(
        [
          '50 минут один на один',
          'Два занятия в неделю в постоянное время',
          'Программа под ваш уровень и цель',
          'Разбор каждой ошибки на уроке',
        ],
        [
          'Ұстазбен жеке 50 минут',
          'Тұрақты уақытта аптасына екі сабақ',
          'Деңгейіңіз бен мақсатыңызға сай бағдарлама',
          'Әр қатені сабақта талдау',
        ],
      ),
      cta: { label: t('Записаться индивидуально', 'Жеке сабаққа жазылу'), to: 'contact', prefill: { program: 2, format: 0 } },
    },
    {
      title: t('Занятия в группе', 'Топтық сабақтар'),
      amount: DATA.group,
      per: t('в месяц', 'айына'),
      items: [
        ...t(
          ['Небольшая женская группа близкого уровня', 'Последовательная общая программа', 'Чтение вслух и обратная связь устазы'],
          ['Деңгейі жақын шағын әйелдер тобы', 'Жүйелі ортақ бағдарлама', 'Дауыстап оқу және ұстаздың кері байланысы'],
        ),
        t(DATA.schedule.ru, DATA.schedule.kk) ||
          t('Расписание и число уроков сообщим до записи', 'Кесте мен сабақ санын жазылуға дейін айтамыз'),
      ],
      cta: { label: t('Записаться в группу', 'Топқа жазылу'), to: 'contact', prefill: { program: 2, format: 1 } },
    },
  ],
});

export const paymentRules = () => ({
  title: t('Об оплате и переносах', 'Төлем және ауыстыру туралы'),
  items: t(
    [
      'Оплата раз в месяц',
      'Индивидуальный урок можно перенести, если предупредить за 24 часа',
      'Перенесённый урок проходит на той же неделе',
      'Без предупреждения урок считается проведённым',
    ],
    [
      'Төлем айына бір рет',
      '24 сағат бұрын ескертсеңіз, жеке сабақ ауыстырылады',
      'Ауыстырылған сабақ сол аптада өтеді',
      'Ескертусіз сабақ өткізілді деп саналады',
    ],
  ),
});

export const giftMessage = () =>
  t(
    'Ассаляму алейкум! Хочу подарить сертификат на уроки в Swadreef Academy. Подскажите, как его оформить.',
    'Ассаламу алейкум! Swadreef Academy сабақтарына сертификат сыйлағым келеді. Қалай рәсімдеуге болады?',
  );

export const gift = () => ({
  title: t('Подарите близкому путь к Корану', 'Жақыныңызға Құранға апарар жол сыйлаңыз'),
  lead: t(
    'Подарочный сертификат на индивидуальные уроки: маме, сестре, дочери, супруге или подруге.',
    'Жеке сабақтарға сыйлық сертификаты: анаңызға, әпкеңізге, қызыңызға, жұбайыңызға немесе құрбыңызға.',
  ),
  images: [
    { img: 's1', alt: t('Лицевая сторона сертификата', 'Сертификаттың алдыңғы беті'), width: 1400, height: 933 },
    { img: 's2', alt: t('Оборот сертификата с аркой', 'Аркасы бар артқы беті'), width: 1400, height: 933 },
  ],
  cta: { label: t('Оформить сертификат', 'Сертификат рәсімдеу'), href: waLink(giftMessage()), message: giftMessage() },
});
