/*
 * Small interactive pieces of the home page: the "do you recognise yourself" block, the word-by-word demo, the letter flashcards
 * and the "lesson from the inside" block that hosts them. Session-state saving of the old file is not content and is not here.
 *
 * Exports
 *   know() -> { title, ariaLabel, items: [{ label, quote, text }] }
 *       three situations; label = short name of the problem, quote = what the student says (with «»), text = how the course answers.
 *       title contains <em>.
 *   wordDemo() -> { title, hint, tipLabel, defaultIndex, words: [{ ar, tip }] }
 *       tap a word of the ayah and read the teacher's tip. tipLabel is the lead-in of the tip ("Устаза подскажет: ").
 *       ar is Arabic, tip may contain <span lang="ar">. defaultIndex = word selected on load.
 *   flashcards() -> { title, hint, flipHint, nextHint, defaultIndex, cards: [{ ar, name, text }] }
 *       a card shows the Arabic letter (front); tapping flips it to name + text (back, with nextHint under it); tapping again goes
 *       to the next letter, cyclically. flipHint is the line under the front side.
 *   inside() -> { title, lead, parts, reading, week, assignment }
 *       title contains <em>. `parts` is the order of the pieces of the block: 'wordDemo', 'reading', 'week', 'flashcards', 'assignment'
 *       (wordDemo and flashcards come from the exports above).
 *       reading    { title, text }                      "you read aloud" tile (decorated in the old design with a voice wave and a mic icon)
 *       week       { title, steps: [{ title, text }] }  how a week of study goes, in order
 *       assignment { title, text, tags: [{ text, status }] }   status: 'ok' (already good) or 'repeat' (to be repeated)
 */
import { t } from '../i18n.js';

export const know = () => ({
  title: t('Узнаёте <em>себя?</em>', 'Өзіңізді <em>таныдыңыз ба?</em>'),
  ariaLabel: t('Узнаёте себя: три ситуации', 'Өзіңізді танисыз ба: үш жағдай'),
  items: [
    {
      label: t('Нет уверенности', 'Сенім жоқ'),
      quote: t('«Читаю, но не знаю, правильно ли»', '«Оқимын, бірақ дұрыс па, білмеймін»'),
      text: t(
        'Устаза слушает вас на каждом уроке и сразу показывает, что поправить.',
        'Ұстаз әр сабақта тыңдап, нені түзету керегін бірден көрсетеді.',
      ),
    },
    {
      label: t('Пропадает постоянство', 'Тұрақтылық жоғалады'),
      quote: t('«Начинаю и бросаю через месяц»', '«Бастаймын да, бір айдан кейін тастап кетемін»'),
      text: t(
        'Постоянное время занятий, короткое задание и паспорт чтения, где виден каждый шаг.',
        'Тұрақты сабақ уақыты, қысқа тапсырма және әр қадам көрінетін оқу паспорты.',
      ),
    },
    {
      label: t('Теория отдельно от чтения', 'Теория оқудан бөлек'),
      quote: t('«Правила знаю, а в чтении забываю»', '«Ережені білемін, оқығанда ұмытып кетемін»'),
      text: t(
        'Каждое правило сразу находим в аятах и читаем вслух, пока оно не станет привычкой.',
        'Әр ережені бірден аяттан тауып, әдетке айналғанша дауыстап оқимыз.',
      ),
    },
  ],
});

export const wordDemo = () => ({
  title: t('Разбираем каждое слово', 'Әр сөзді талдаймыз'),
  hint: t('Нажмите на слово из аята', 'Аяттағы сөзді басыңыз'),
  tipLabel: t('Устаза подскажет: ', 'Ұстаз кеңесі: '),
  defaultIndex: 0,
  words: [
    {
      ar: 'ٱلْحَمْدُ',
      tip: t(
        '<span lang="ar">ح</span> выходит из середины горла. Не заменяем её на ه.',
        '<span lang="ar">ح</span> тамақтың ортасынан шығады. Оны ه әрпімен алмастырмаймыз.',
      ),
    },
    { ar: 'لِلَّهِ', tip: t('Перед именем Аллаһа кясра, поэтому лям мягкий.', 'Аллаһ есімінің алдында кәсра, сондықтан ләм жіңішке.') },
    {
      ar: 'رَبِّ',
      tip: t(
        '<span lang="ar">ر</span> с фатхой твёрдая, а <span lang="ar">ب</span> удвоенная: губы смыкаем плотно.',
        'Фатхалы <span lang="ar">ر</span> жуан, ал <span lang="ar">ب</span> шәддалы: ерінді нық жабамыз.',
      ),
    },
    {
      ar: 'ٱلْعَـٰلَمِينَ',
      tip: t(
        '<span lang="ar">ع</span> звучит из середины горла, долгую «а» после неё тянем два счёта.',
        '<span lang="ar">ع</span> тамақтың ортасынан шығады, одан кейінгі созылыңқы дыбысты екі санақ созамыз.',
      ),
    },
  ],
});

export const flashcards = () => ({
  title: t('Карточки букв', 'Әріп карточкалары'),
  hint: t('Вспомните, откуда выходит звук', 'Дыбыс қайдан шығатынын еске түсіріңіз'),
  flipHint: t('Нажмите, чтобы перевернуть', 'Аудару үшін басыңыз'),
  nextHint: t('Следующая буква →', 'Келесі әріп →'),
  defaultIndex: 0,
  cards: [
    { ar: 'ق', name: t('Қоф', 'Қоф'), text: t('от корня языка, звук твёрдый', 'тілдің түбінен, жуан дыбыс') },
    { ar: 'ح', name: t('Ха', 'Ха'), text: t('из середины горла, чистый выдох', 'тамақтың ортасынан, таза дем') },
    { ar: 'ه', name: t('Һә', 'Һә'), text: t('с самого низа горла', 'тамақтың ең түбінен') },
    { ar: 'ع', name: t('Айн', 'Айн'), text: t('из середины горла, со звоном', 'тамақтың ортасынан, үнді') },
    { ar: 'م', name: t('Мим', 'Мим'), text: t('губы смыкаются, звук идёт в нос', 'ерін жабылып, дыбыс мұрынға барады') },
  ],
});

export const inside = () => ({
  title: t('Урок <em>изнутри</em>', 'Сабақтың <em>іші</em>'),
  lead: t(
    'Нажимайте на слова и карточки: примерно так мы разбираем чтение.',
    'Сөздер мен карточкаларды басыңыз: оқуды шамамен осылай талдаймыз.',
  ),
  parts: ['wordDemo', 'reading', 'week', 'flashcards', 'assignment'],
  reading: {
    title: t('Вы читаете вслух', 'Сіз дауыстап оқисыз'),
    text: t('Устаза слушает и поправляет сразу', 'Ұстаз тыңдап, бірден түзетеді'),
  },
  week: {
    title: t('Как проходит неделя', 'Апта қалай өтеді'),
    steps: [
      { title: t('Урок с устазой', 'Ұстазбен сабақ'), text: t('новая тема и чтение', 'жаңа тақырып және оқу') },
      { title: t('Короткое задание', 'Қысқа тапсырма'), text: t('повторяете понемногу', 'аздап қайталайсыз') },
      {
        title: t('Практика в MyQamar', 'MyQamar-дағы жаттығу'),
        text: t('слушаете кари, читаете мусхаф', 'қариды тыңдап, мұсхаф оқисыз'),
      },
      { title: t('Второй урок', 'Екінші сабақ'), text: t('проверяем и закрепляем', 'тексеріп, бекітеміз') },
      { title: t('Отметка в паспорте', 'Паспорттағы белгі'), text: t('видно, что уже получается', 'не шығып жатқаны көрінеді') },
    ],
  },
  assignment: {
    title: t('Задание с разбором', 'Талдауы бар тапсырма'),
    text: t(
      'Отправляете запись чтения, устаза отмечает, что уже ровно, а что повторить',
      'Оқу жазбасын жібересіз, ұстаз не дұрыс, нені қайталау керегін белгілейді',
    ),
    tags: [
      { text: t('Мадды ровные', 'Мәдтер біркелкі'), status: 'ok' },
      { text: t('Гунна слышна', 'Ғунна естіледі'), status: 'ok' },
      { text: t('Повторить ح', 'ح қайталау'), status: 'repeat' },
      { text: t('Калькаля верная', 'Қалқала дұрыс'), status: 'ok' },
      { text: t('Не спешить на остановке', 'Тоқтағанда асықпау'), status: 'repeat' },
    ],
  },
});
