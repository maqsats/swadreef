/*
 * Level tests ("Проверьте свой уровень"): content only, no markup.
 *
 * Exports (all functions, language resolved at call time):
 *
 *   tests() -> [ test, test ]   order: beginner test first, then the test for those who finished tajweed
 *     test = {
 *       id: 'beginner' | 'tasheeh',
 *       name,                 test name, also used inside the WhatsApp message
 *       cardAr,               Arabic sample shown on the test's choice card
 *       description,          text of the choice card
 *       levels: [ { minScore, title, text, program: { to } } x3 ]
 *                             result levels, ordered by minScore ascending. The level is the LAST one whose
 *                             minScore <= score. Beginner: 0 / 4 / 8. Tasheeh: 0 / 5 / 8.
 *                             program: route id of the programme recommended at that level.
 *       questions: [ question x10 ]
 *     }
 *     question = {
 *       question,             prompt
 *       ar?,                  Arabic sample shown under the prompt (absent when the question has none)
 *       highlight?,           the part of `ar` that is visually marked (a substring of `ar`)
 *       options,              array of 3 strings
 *       optionsAr?,           true when the options themselves are Arabic letters (shown as Arabic text)
 *       correct,              index into options of the right answer
 *       explanation,          text shown after the answer is given
 *       lesson,               { to: <route id of a lesson page> } or null; a wrong answer adds that lesson
 *                             to the "what to repeat" list (null = nothing to repeat)
 *     }
 *
 *   quizLabels() -> {
 *     choose: { note },                                       note under the two choice cards
 *     start,                                                    button on a choice card
 *     progress(n)  -> 'Вопрос n из 10' (n is 1-based)           progress text above the question
 *     idk,                                                      "I don't know" button (answer index 9, counts as wrong)
 *     right, wrong,                                             headline of the feedback after an answer
 *     next, finish,                                             button after an answer (finish on the 10th question)
 *     prev, change,                                             "previous question" / "change test" buttons
 *     result: { outOf, repeatTitle, disclaimer, send, about, another }
 *   }
 *
 *   quizResultMessage({ testName, score, levelTitle, weakTopics }) -> string
 *     WhatsApp text. Lines are one paragraph: greeting + result sentence, then (only if weakTopics is not
 *     empty) " Хочу повторить: <names joined by ', '>.", then " Помогите подобрать программу.".
 *     weakTopics = array of the lesson names for the wrong answers (looked up from the lesson content).
 *     The link is https://wa.me/<DATA.phone>?text=<encodeURIComponent(message)>.
 *
 *   testCard() -> teaser block on other pages: { title, lead, start, seeResult, sample: { label, question, ar }, to }
 *     start: button label while the test is not finished; seeResult: label when all 10 answers are given
 *     and the result is on screen. Both lead to route `to` ('test').
 *
 * Scoring rules of the old site (a re-implementation must keep them):
 *   - 10 questions per test; the score is the number of answers equal to `correct`.
 *   - Unanswered or "I don't know" (index 9) is wrong. An answer cannot be changed once given.
 *   - Result level thresholds are in `levels` (see above). "What to repeat" = distinct `lesson` values of
 *     wrongly answered questions, in order of first appearance, skipping null.
 */
import { t } from '../i18n.js';

const beginnerQuestions = () => [
  {
    question: t('Сколько букв в арабском алфавите?', 'Араб әліпбиінде неше әріп бар?'),
    options: ['26', '28', '33'],
    correct: 1,
    explanation: t('В алфавите 28 букв, все они согласные.', 'Әліпбиде 28 әріп бар, бәрі дауыссыз.'),
    lesson: null,
  },
  {
    question: t('Какая это буква?', 'Бұл қай әріп?'),
    ar: 'ج',
    options: t(['Джим', 'Ха', 'Син'], ['Жим', 'Ха', 'Син']),
    correct: 0,
    explanation: t(
      'Это джим: точка внутри. У ح точки нет, у خ она сверху.',
      'Бұл жим: нүктесі ішінде. ح әрпінде нүкте жоқ, خ әрпінде үстінде.',
    ),
    lesson: { to: 'makhraj' },
  },
  {
    question: t('Как это прочитать?', 'Мұны қалай оқимыз?'),
    ar: 'بَ بِ بُ',
    options: t(['бу, ба, би', 'би, бу, ба', 'ба, би, бу'], ['бу, бә, би', 'би, бу, бә', 'бә, би, бу']),
    correct: 2,
    explanation: t('Фатха даёт «а», кясра «и», дамма «у».', 'Фатха «ә», кәсра «и», дамма «у» дыбысын береді.'),
    lesson: null,
  },
  {
    question: t('Откуда выходит эта буква?', 'Бұл әріп қайдан шығады?'),
    ar: 'ق',
    options: t(['Между губами', 'От корня языка', 'С кончика языка'], ['Екі еріннің арасынан', 'Тілдің түбінен', 'Тілдің ұшынан']),
    correct: 1,
    explanation: t('Корень языка касается мягкого нёба.', 'Тілдің түбі жұмсақ таңдайға тиеді.'),
    lesson: { to: 'makhraj' },
  },
  {
    question: t('В каком ряду буквы калькали?', 'Қай қатарда қалқала әріптері?'),
    options: ['ن م و ي ل', 'ء ه ع ح غ خ', 'ق ط ب ج د'],
    optionsAr: true,
    correct: 2,
    explanation: t('Эти пять букв с сукуном слегка отскакивают.', 'Осы бес әріп сукунды болса, сәл серпіледі.'),
    lesson: { to: 'qalqala' },
  },
  {
    question: t('Что происходит с нун перед ب?', 'ب алдындағы нунға не болады?'),
    ar: 'مِنۢ بَعْدِ',
    options: t(['Превращается в мим', 'Читается ясно', 'Исчезает без следа'], ['Мимге айналады', 'Анық оқылады', 'Ізсіз жоғалады']),
    correct: 0,
    explanation: t(
      'Нун звучит как мим с гунной, об этом напоминает маленький م над буквой.',
      'Нун ғуннамен мим болып естіледі, әріп үстіндегі кішкентай م осыны ескертеді.',
    ),
    lesson: { to: 'nun' },
  },
  {
    question: t('Сколько счётов тянем выделенное слово?', 'Белгіленген сөзді неше санақ созамыз?'),
    ar: 'وَلَا ٱلضَّآلِّينَ',
    highlight: 'ٱلضَّآلِّينَ',
    options: t(['Два', 'Четыре', 'Шесть'], ['Екі', 'Төрт', 'Алты']),
    correct: 2,
    explanation: t(
      'После долгого звука стоит удвоенная буква, поэтому шесть счётов.',
      'Созылыңқы дыбыстан кейін шәддалы әріп тұр, сондықтан алты санақ.',
    ),
    lesson: { to: 'madd' },
  },
  {
    question: t('Как читаем мим перед ب?', 'ب алдындағы мимді қалай оқимыз?'),
    ar: 'تَرْمِيهِم بِحِجَارَةٍ',
    options: t(['Ясно, без гунны', 'Прячем, с гунной', 'Не читаем'], ['Ғуннасыз, анық', 'Ғуннамен жасырамыз', 'Оқымаймыз']),
    correct: 1,
    explanation: t(
      'Это ихфа: губы почти смыкаются, гунна звучит два счёта.',
      'Бұл ихфа: ерін сәл ғана түйіседі, ғунна екі санақ естіледі.',
    ),
    lesson: { to: 'mim' },
  },
  {
    question: t('Каким будет лям в слове «Аллаһ»?', '«Аллаһ» сөзіндегі ләм қандай болады?'),
    ar: 'فِى دِينِ ٱللَّهِ',
    options: t(['Мягким', 'Твёрдым', 'Его не слышно'], ['Жіңішке', 'Жуан', 'Естілмейді']),
    correct: 0,
    explanation: t('Перед словом кясра, значит, лям мягкий.', 'Сөздің алдында кәсра тұр, демек ләм жіңішке.'),
    lesson: { to: 'allah' },
  },
  {
    question: t('Над словом стоит знак ج. Что он означает?', 'Сөз үстінде ج белгісі тұр. Ол нені білдіреді?'),
    ar: 'وَٱسْتَغْفِرْهُ ۚ إِنَّهُۥ',
    options: t(
      ['Останавливаться нельзя', 'Можно и остановиться, и продолжить', 'Здесь делаем земной поклон'],
      ['Тоқтауға болмайды', 'Тоқтауға да, жалғастыруға да болады', 'Мұнда сәжде жасаймыз'],
    ),
    correct: 1,
    explanation: t('Этот знак оставляет выбор за вами.', 'Бұл белгі таңдауды өзіңізге қалдырады.'),
    lesson: { to: 'waqf' },
  },
];

const tasheehQuestions = () => [
  {
    question: t('Что делаем с выделенным нун?', 'Белгіленген нунды не істейміз?'),
    ar: 'مِن شَرِّ مَا خَلَقَ',
    highlight: 'مِن شَرِّ',
    options: t(['Читаем ясно', 'Прячем, с гунной', 'Сливаем'], ['Анық оқимыз', 'Ғуннамен жасырамыз', 'Қосамыз']),
    correct: 1,
    explanation: t('После нун стоит ش: это ихфа, гунна два счёта.', 'Нуннан кейін ش тұр: бұл ихфа, ғунна екі санақ.'),
    lesson: { to: 'nun' },
  },
  {
    question: t('Какое здесь правило?', 'Мұнда қандай ереже?'),
    ar: 'فَمَن يَعْمَلْ',
    highlight: 'فَمَن يَعْمَلْ',
    options: t(['Изхар', 'Идгам без гунны', 'Идгам с гунной'], ['Изһар', 'Ғуннасыз идғам', 'Ғуннамен идғам']),
    correct: 2,
    explanation: t('Нун сливается с ي, а гунна остаётся.', 'Нун ي әрпіне қосылады, ғунна сақталады.'),
    lesson: { to: 'nun' },
  },
  {
    question: t('А здесь?', 'Ал мұнда?'),
    ar: 'وَلَمْ يَكُن لَّهُۥ',
    highlight: 'يَكُن لَّهُۥ',
    options: t(['Идгам без гунны', 'Идгам с гунной', 'Ихфа'], ['Ғуннасыз идғам', 'Ғуннамен идғам', 'Ихфа']),
    correct: 0,
    explanation: t('Перед ل и ر нун сливается полностью, без гунны.', 'ل мен ر алдында нун ғуннасыз, толық қосылады.'),
    lesson: { to: 'nun' },
  },
  {
    question: t('Как читаем нун?', 'Нунды қалай оқимыз?'),
    ar: 'مِّنْ خَوْفٍ',
    highlight: 'مِّنْ خَوْفٍ',
    options: t(['Прячем', 'Ясно, без лишней задержки', 'Превращаем в мим'], ['Жасырамыз', 'Анық, артық кідіріссіз', 'Мимге айналдырамыз']),
    correct: 1,
    explanation: t('خ — буква горла, поэтому изхар.', 'خ — тамақ әрпі, сондықтан изһар.'),
    lesson: { to: 'nun' },
  },
  {
    question: t('Как читаем мим?', 'Мимді қалай оқимыз?'),
    ar: 'لَكُمْ دِينُكُمْ',
    highlight: 'لَكُمْ دِينُكُمْ',
    options: t(['Ясно', 'Прячем, с гунной', 'Сливаем'], ['Анық', 'Ғуннамен жасырамыз', 'Қосамыз']),
    correct: 0,
    explanation: t('После мима нет ни ب, ни م: изхар.', 'Мимнен кейін ب да, م да жоқ: изһар.'),
    lesson: { to: 'mim' },
  },
  {
    question: t('Сколько счётов тянем?', 'Неше санақ созамыз?'),
    ar: 'إِذَا جَآءَ',
    highlight: 'جَآءَ',
    options: t(['Два', 'Шесть', 'Четыре или пять'], ['Екі', 'Алты', 'Төрт немесе бес']),
    correct: 2,
    explanation: t(
      'Долгий звук и хамза в одном слове: четыре или пять счётов.',
      'Созылыңқы дыбыс пен хамза бір сөзде: төрт немесе бес санақ.',
    ),
    lesson: { to: 'madd' },
  },
  {
    question: t('Как прочитать слово, если остановиться на нём?', 'Осы сөзде тоқтасақ, қалай оқимыз?'),
    ar: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ',
    highlight: 'أَحَدٌ',
    options: t(
      ['С танвином: «ахадун»', 'С сукуном и отскоком в конце', 'С долгой «а» в конце'],
      ['Тәнуинмен: «ахадун»', 'Сукунмен, соңында серпіліспен', 'Соңында созылыңқы «а» дыбысымен'],
    ),
    correct: 1,
    explanation: t(
      'На остановке танвин уходит, د получает сукун, и слышна калькаля.',
      'Тоқтағанда тәнуин түседі, د сукунды болып, қалқала естіледі.',
    ),
    lesson: { to: 'waqf' },
  },
  {
    question: t('Какая здесь ر?', 'Мұндағы ر қандай?'),
    ar: 'مِن شَرِّ',
    highlight: 'شَرِّ',
    options: t(['Мягкая', 'Твёрдая', 'Её не слышно'], ['Жіңішке', 'Жуан', 'Естілмейді']),
    correct: 0,
    explanation: t('Под ر стоит кясра, поэтому она мягкая.', 'ر астында кәсра тұр, сондықтан жіңішке.'),
    lesson: null,
  },
  {
    question: t('Чем ص отличается от س?', 'ص әрпінің س әрпінен айырмасы неде?'),
    ar: 'ص س',
    options: t(
      ['Другим местом выхода', 'Только длительностью', 'Твёрдостью, место у них одно'],
      ['Шығу орны басқа', 'Тек ұзақтығы', 'Жуандығы, шығу орны бір'],
    ),
    correct: 2,
    explanation: t(
      'Махрадж общий, но у ص корень языка поднимается, и звук твёрдый.',
      'Махражы ортақ, бірақ ص әрпінде тілдің түбі көтеріліп, дыбыс жуан болады.',
    ),
    lesson: { to: 'sifat' },
  },
  {
    question: t('Что важно в удвоенном нун?', 'Шәддалы нунда не маңызды?'),
    ar: 'بِرَبِّ ٱلنَّاسِ',
    highlight: 'ٱلنَّاسِ',
    options: t(['Прочитать быстро', 'Держать гунну два счёта', 'Сделать отскок'], ['Тез оқу', 'Ғуннаны екі санақ ұстау', 'Серпіліс жасау']),
    correct: 1,
    explanation: t('ن и م с шаддой всегда держат гунну около двух счётов.', 'Шәддалы ن мен م әрқашан ғуннаны екі санақтай ұстайды.'),
    lesson: null,
  },
];

export const tests = () => [
  {
    id: 'beginner',
    name: t('Таджвид', 'Тәжуид'),
    cardAr: 'أ ب ت',
    description: t(
      'Для начинающих и тех, кто знает часть правил. От букв до остановок.',
      'Жаңа бастағандарға және ережелердің бір бөлігін білетіндерге. Әріптен тоқтау белгілеріне дейін.',
    ),
    levels: [
      {
        minScore: 0,
        title: t('Начинаем с основ', 'Негізден бастаймыз'),
        text: t(
          'Вам подойдёт «Таджвид с нуля»: спокойно, от первых букв и звуков. Знать что-либо заранее не нужно.',
          'Сізге «Нөлден тәжуид» сай келеді: алғашқы әріптер мен дыбыстардан, асықпай. Алдын ала ештеңе білу қажет емес.',
        ),
        program: { to: 'tajweed' },
      },
      {
        minScore: 4,
        title: t('База уже есть', 'Негіз бар'),
        text: t(
          'Вы уже знаете часть правил. Осталось собрать их в систему и закрепить в чтении.',
          'Ережелердің бір бөлігін білесіз. Енді оларды жүйеге келтіріп, оқуда бекіту қалды.',
        ),
        program: { to: 'tajweed' },
      },
      {
        minScore: 8,
        title: t('Сильная база', 'Мықты негіз'),
        text: t(
          'Правила вы знаете. Следующий шаг: проверить, как они звучат в вашем чтении. Этим занимается «Тасхих».',
          'Ережелерді білесіз. Келесі қадам: олардың оқуыңызда қалай естілетінін тексеру. Мұнымен «Тасхих» айналысады.',
        ),
        program: { to: 'tasheeh' },
      },
    ],
    questions: beginnerQuestions(),
  },
  {
    id: 'tasheeh',
    name: t('Тасхих', 'Тасхих'),
    cardAr: 'تَصْحِيح',
    description: t(
      'Для тех, кто уже прошёл таджвид и читает. Правила прямо в аятах.',
      'Тәжуидті өтіп, Құран оқитындарға. Ережелер бірден аяттарда.',
    ),
    levels: [
      {
        minScore: 0,
        title: t('Освежим правила', 'Ережелерді жаңартамыз'),
        text: t(
          'Часть правил стоит повторить. Начните с тем ниже, а на уроке соберём их в систему.',
          'Ережелердің бір бөлігін қайталаған жөн. Төмендегі тақырыптардан бастаңыз, сабақта жүйеге келтіреміз.',
        ),
        program: { to: 'tajweed' },
      },
      {
        minScore: 5,
        title: t('Правила есть, закрепляем', 'Ереже бар, бекітеміз'),
        text: t(
          'Вы знаете правила. Тасхих поможет, чтобы они звучали ровно в каждом аяте.',
          'Ережелерді білесіз. Тасхих олардың әр аятта біркелкі естілуіне көмектеседі.',
        ),
        program: { to: 'tasheeh' },
      },
      {
        minScore: 8,
        title: t('Готовы к тонкой работе', 'Нәзік жұмысқа дайынсыз'),
        text: t(
          'Знания крепкие. Дальше важно, чтобы устаза услышала ваше чтение и поправила тонкие места.',
          'Біліміңіз берік. Енді ұстаз оқуыңызды тыңдап, нәзік тұстарын түзеткені маңызды.',
        ),
        program: { to: 'tasheeh' },
      },
    ],
    questions: tasheehQuestions(),
  },
];

export const quizLabels = () => ({
  choose: {
    note: t(
      '10 вопросов, около трёх минут. После каждого ответа есть объяснение.',
      '10 сұрақ, шамамен үш минут. Әр жауаптан кейін түсіндірме бар.',
    ),
  },
  start: t('Начать тест', 'Тестті бастау'),
  progress: (n) => t(`Вопрос ${n} из 10`, `10 сұрақтың ${n}-і`),
  idk: t('Не знаю', 'Білмеймін'),
  right: t('Верно.', 'Дұрыс.'),
  wrong: t('Правильный ответ отмечен.', 'Дұрыс жауап белгіленді.'),
  next: t('Дальше', 'Әрі қарай'),
  finish: t('Узнать результат', 'Нәтижені көру'),
  prev: t('Предыдущий вопрос', 'Алдыңғы сұрақ'),
  change: t('Сменить тест', 'Тестті ауыстыру'),
  result: {
    outOf: t('из 10', '/ 10'),
    repeatTitle: t('Что повторить', 'Нені қайталау керек'),
    disclaimer: t(
      'Тест показывает знание правил. Как звучат ваши буквы, услышит только устаза на живом уроке.',
      'Тест ережені білуді көрсетеді. Әріптеріңіздің қалай естілетінін тірі сабақта ұстаз ғана естиді.',
    ),
    send: t('Отправить результат устазе', 'Нәтижені ұстазға жіберу'),
    about: t('О программе', 'Бағдарлама туралы'),
    another: t('Выбрать другой тест', 'Басқа тест таңдау'),
  },
});

export const quizResultMessage = ({ testName, score, levelTitle, weakTopics = [] }) =>
  t(
    `Ассаляму алейкум! Я прошла тест «${testName}» на сайте Swadreef Academy: ${score} из 10, «${levelTitle}».`,
    `Ассаламу алейкум! Swadreef Academy сайтында «${testName}» тестін тапсырдым: 10-нан ${score}, «${levelTitle}».`,
  ) +
  (weakTopics.length ? t(' Хочу повторить: ', ' Қайталағым келеді: ') + weakTopics.join(', ') + '.' : '') +
  t(' Помогите подобрать программу.', ' Бағдарлама таңдауға көмектесіңізші.');

export const testCard = () => ({
  title: t('Проверьте <em>свой уровень</em>', 'Деңгейіңізді <em>тексеріңіз</em>'),
  lead: t(
    'Два коротких теста: «Таджвид» для начинающих и «Тасхих» для тех, кто правила уже прошёл. В конце увидите, с чего лучше начать.',
    'Екі қысқа тест: жаңа бастағандарға «Тәжуид» және ережелерді өткендерге «Тасхих». Соңында неден бастаған дұрыс екенін көресіз.',
  ),
  start: t('Пройти тест', 'Тест тапсыру'),
  seeResult: t('Посмотреть мой результат', 'Нәтижемді көру'),
  to: 'test',
  sample: {
    label: t('Пример вопроса', 'Сұрақ үлгісі'),
    question: t('Какая это буква?', 'Бұл қай әріп?'),
    ar: 'ج',
  },
});
