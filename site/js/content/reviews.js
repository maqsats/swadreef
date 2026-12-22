/* Texts around reviews. The reviews themselves stay in DATA.reviews (site.js). Every export is a function.

   res8()          "What you get in 8 lessons": { title, lead, steps: [{ letter, title, text }], chips: [{ ar, text }], note }
                   title contains <b>; steps are point A and point B; chips are three sample skills, ar is shown as an Arabic sample.
   reviewsHome()   { title, cta: { label, to } } heading of the review strip on the home page (reviews with a short version, DATA.reviews[].h).
   reviewsPage()   { title, lead } page heading.
   invite()        { title, lead, cta: { label, href, message } } "Вы учились у нас?"; href opens WhatsApp with the message.
   reviewMessage() WhatsApp message text for leaving a review. */
import { t } from '../i18n.js';
import { waLink } from './site.js';

export const res8 = () => ({
  title: t('Что вы получите за <b>8</b> уроков?', '<b>8</b> сабақта не аласыз?'),
  lead: t('Для тех, кто начинает с самого начала.', 'Ең басынан бастайтындарға.'),
  steps: t(
    [
      ['А', 'Точка А', 'Изучаете буквы с нуля'],
      ['Б', 'Точка Б', 'Освоите весь алфавит с практикой чтения и объяснением махраджей'],
    ],
    [
      ['А', 'А нүктесі', 'Әріптерді нөлден бастап үйренесіз'],
      ['Б', 'Б нүктесі', 'Бүкіл әліпбиді оқу тәжірибесімен және махраждардың түсіндірмесімен меңгересіз'],
    ],
  ).map(([letter, title, text]) => ({ letter, title, text })),
  chips: [
    { ar: 'بَ', text: t('Буквы и харакаты', 'Әріптер мен харакаттар') },
    { ar: 'قُلْ', text: t('Слова и короткие аяты', 'Сөздер мен қысқа аяттар') },
    { ar: 'ق', text: t('Махраджи: где рождается звук', 'Махраждар: дыбыс қайдан шығады') },
  ],
  note: t(
    'Темп у каждой свой. Если нужно больше времени, спокойно продолжаем.',
    'Әркімнің қарқыны әртүрлі. Көбірек уақыт керек болса, асықпай жалғастырамыз.',
  ),
});

export const reviewsHome = () => ({
  title: t('Отзывы учениц', 'Шәкірттердің кері байланысы'),
  cta: { label: t('Читать все отзывы', 'Барлық пікірлер'), to: 'reviews' },
});

export const reviewsPage = () => ({
  title: t('Отзывы учениц', 'Шәкірттердің кері байланысы'),
  lead: t(
    'Слова учениц и слушательниц из личных сообщений, на языке оригинала.',
    'Шәкірттер мен тыңдаушылардың жеке хабарламаларынан. Орысша жазылғандары қазақшаға аударылды.',
  ),
});

export const reviewMessage = () =>
  t(
    'Ассаляму алейкум! Хочу оставить отзыв об обучении в Swadreef Academy.',
    'Ассаламу алейкум! Swadreef Academy туралы пікір қалдырғым келеді.',
  );

export const invite = () => ({
  title: t('Вы учились у нас?', 'Бізде оқыдыңыз ба?'),
  lead: t(
    'Расскажите, что изменилось в вашем чтении. Подойдёт текст, голосовое или видео. Имя можно не указывать.',
    'Оқуыңызда не өзгергенін айтып беріңіз. Мәтін, дауыстық хабарлама немесе видео жарайды. Есіміңізді көрсетпеуге болады.',
  ),
  cta: { label: t('Оставить отзыв', 'Пікір қалдыру'), href: waLink(reviewMessage()), message: reviewMessage() },
});
