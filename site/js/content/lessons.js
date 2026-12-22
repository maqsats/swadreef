/*
 * Lesson examples (the ten sample "topics"): ids, names, card texts and the full lesson bodies as typed blocks, plus the home-page
 * "lessons" block, the carousel texts and the grouping of the topics index. Pure content: no layout, no class names.
 *
 * Conventions
 * - Every export is a function, so the language is resolved when it is called.
 * - Inline markup inside a sentence: <b>, <em>, <br>, <span lang="ar">...</span> for Arabic inside Russian/Kazakh text.
 * - Arabic examples (field `ar`) wrap the part that shows the rule in <mark>...</mark>.
 * - `ref` is an ayah reference "surah:ayah" (for example '1:2'). It is shown as "<labels().quran>, <ref>".
 * - Standalone Arabic (a word, an ayah piece, a letter, a rule name) always sits in a field called `ar` (or `letters`, a space separated
 *   list of letters or vowel signs).
 *
 * lessons() -> Lesson[]   (ten lessons, in the order of the old route list)
 *   Lesson = {
 *     id,                      route id: 'makhraj' | 'nun' | 'madd' | 'qalqala' | 'mim' | 'allah' | 'waqf' | 'sifat' | 'joining' | 'mistakes'
 *     name,                    lesson title
 *     subtitle,                one-line description (the old page appended a full stop when showing it as a page lead)
 *     card,                    decoration of the topic card: { glyph } (Arabic glyph) or { image: { img, alt, width, height } }
 *     carousel,                home carousel card: { glyph (Arabic glyph), quote: { ar, ref } }
 *     blocks: Block[]          the lesson body, in reading order
 *   }
 *
 * Block vocabulary (type -> fields)
 *   summary   { text }                      the "in plain words" introduction (heading text: labels().plainWords)
 *   caption   { text }                      one line that introduces the visual block(s) that follow
 *   widget    { name, params }              an interactive piece the page must embed:
 *               'makhrajViewer'  the 3D mouth/throat model with the 17 articulation points (data: makhraj.js).
 *                                params { initialPoint }: index of the point selected on load (0-based, index into makhrajPoints()).
 *               'nunLetterMap'   tap a letter that follows nun with sukun and see the rule and a Quranic word (data: rules.js).
 *                                params { initialLetter }: Arabic letter selected on load.
 *   rules     { items: Rule[] }             a numbered list of tajweed rules (the old file showed each rule in its own colour)
 *               Rule = { tone, name, ar, letters?, gist, beats?, text, examples: Example[] }
 *               tone      semantic key of the rule, used to highlight its letters and examples (see tones below)
 *               name      rule name in the page language,  ar  the same name in Arabic
 *               letters   letters (or vowel signs) that trigger the rule, omitted when none
 *               gist      the short key phrase of the rule (for madd rules this is the length in counts)
 *               beats     only for madd rules, how many counts the stretch lasts: { base, extra }.
 *                         base = counts that are always held, extra = further counts that are allowed or required in some cases
 *                         (the old file drew base as solid bars and extra as lighter bars); the text in `gist` says the same in words
 *               text      explanation
 *   letters   { items: [{ ar, example: { ar, ref } }] }   a few letters, each with one Quranic word
 *   entries   { items: Entry[] }            a plain list of notions; Entry = { label?, letter?, ar?, text }
 *               label  title text, letter  title that is itself one Arabic letter (the old page showed it as a large glyph),
 *               ar     Arabic sample (letters, a sign, the forms of a letter written with spaces: isolated, initial, medial, final)
 *   examples  { items: Example[] }          "right in the Quran" examples (heading text: labels().inQuran)
 *               Example = { ar, note, ref }  ar contains <mark> around the part the note is about
 *   question  { prompt, options, correct, explanation }   the short self-check at the end; correct = index into options;
 *                                           explanation is shown after a right answer (labels().tryAgain after a wrong one)
 *
 * Tones (the rule being shown; each rule of a lesson has its own tone)
 *   izhar            clear pronunciation of nun or mim sakinah
 *   idgham           merging of nun or mim sakinah into the next letter
 *   iqlab            nun turns into mim before ba
 *   ikhfa            hiding of nun or mim sakinah, ghunnah stays
 *   madd-natural     natural madd, 2 counts
 *   madd-muttasil    connected madd (hamza in the same word)
 *   madd-munfasil    separated madd (hamza at the start of the next word)
 *   madd-arid        madd before a stop
 *   madd-lazim       obligatory madd (permanent sukun after the long vowel)
 *   qalqala-sughra   light qalqala inside a word
 *   qalqala-kubra    stronger qalqala when stopping on the letter
 *   qalqala-akbar    strongest qalqala, stopping on a letter with shaddah
 *   tafkhim          heavy (thick) lam in the word of Allah
 *   tarqiq           light (thin) lam in the word of Allah
 *
 * lessonGroups() -> [{ title, lessons: lessonId[] }]   how the topics index groups the lessons; keep the order
 * labels() -> small texts around a lesson body (see the object)
 * carousel() -> texts of the home-page carousel of lessons
 * lessonsBlock() -> texts of the home-page block about how the lessons run, plus the entry cards to the examples
 */
import { t } from '../i18n.js';

export const lessons = () => [
  {
    id: 'makhraj',
    name: t('Махраджи', 'Махраждар'),
    subtitle: t('Откуда выходит каждый звук: объёмная модель рта, 17 мест', 'Әр дыбыс қайдан шығады: ауыздың көлемді моделі, 17 орын'),
    card: { image: { img: 'mouth', alt: '', width: 120, height: 120 } },
    carousel: { glyph: 'ع', quote: { ar: 'قُلْ', ref: '112:1' } },
    blocks: [
      {
        type: 'summary',
        text: t(
          'Скажите «м», потом «к». Сначала сомкнулись губы, потом сработал корень языка. Место, где рождается звук, и есть махрадж.',
          'Алдымен «м», кейін «к» деп айтыңыз. Әуелі ерін жабылды, содан соң тілдің түбі жұмыс істеді. Дыбыс шығатын осы орын махраж деп аталады.',
        ),
      },
      { type: 'caption', text: t('Выберите букву и посмотрите, как двигается язык', 'Әріпті таңдап, тілдің қалай қозғалатынын көріңіз') },
      { type: 'widget', name: 'makhrajViewer', params: { initialPoint: 4 } },
      {
        type: 'examples',
        items: [
          {
            ar: '<mark>ٱلْحَمْدُ</mark> لِلَّهِ رَبِّ ٱلْعَٰلَمِينَ',
            note: t('<span lang="ar">ح</span> выходит из середины горла', '<span lang="ar">ح</span> тамақтың ортасынан шығады'),
            ref: '1:2',
          },
          {
            ar: '<mark>قُلْ</mark> هُوَ ٱللَّهُ أَحَدٌ',
            note: t('<span lang="ar">ق</span> рождается у корня языка', '<span lang="ar">ق</span> тілдің түбінен шығады'),
            ref: '112:1',
          },
          {
            ar: '<mark>مَٰلِكِ</mark> يَوْمِ ٱلدِّينِ',
            note: t('<span lang="ar">م</span> звучит, когда смыкаются губы', '<span lang="ar">م</span> екі ерін жабылғанда шығады'),
            ref: '1:4',
          },
        ],
      },
      {
        type: 'question',
        prompt: t('Где рождается буква ب?', 'ب әрпі қайдан шығады?'),
        options: [t('В горле', 'Тамақтан'), t('Между губами', 'Екі еріннің арасынан'), t('На кончике языка', 'Тілдің ұшынан')],
        correct: 1,
        explanation: t('Верно: губы смыкаются, как и в م.', 'Дұрыс: م әрпіндегідей ерін жабылады.'),
      },
    ],
  },
  {
    id: 'nun',
    name: t('Нун с сукуном', 'Сукунды нун'),
    subtitle: t('Четыре правила и одна подсказка', 'Төрт ереже және бір кеңес'),
    card: { glyph: 'نْ' },
    carousel: { glyph: 'نْ', quote: { ar: 'مِن شَرِّ', ref: '113:2' } },
    blocks: [
      {
        type: 'summary',
        text: t(
          'Не нужно гадать, как читать нун. Посмотрите на следующую букву: она подскажет.',
          'Нунды қалай оқу керегін болжаудың қажеті жоқ. Келесі әріпке қараңыз: ол айтып береді.',
        ),
      },
      { type: 'caption', text: t('Четыре варианта, и других нет', 'Төрт-ақ жағдай бар, басқасы жоқ') },
      {
        type: 'rules',
        items: [
          {
            tone: 'izhar',
            name: t('Изхар', 'Изһар'),
            ar: 'إِظْهَار',
            letters: 'ء ه ع ح غ خ',
            gist: t('Ясно', 'Анық'),
            text: t('Нун слышно ясно, без задержки.', 'Нун кідіріссіз, анық естіледі.'),
            examples: [
              {
                ar: 'صِرَٰطَ ٱلَّذِينَ <mark>أَنْعَمْتَ</mark>',
                note: t('После нун стоит <span lang="ar">ع</span>', 'Нуннан кейін <span lang="ar">ع</span>'),
                ref: '1:7',
              },
              {
                ar: 'وَأَمَّا <mark>مَنْ خَفَّتْ</mark>',
                note: t('После нун стоит <span lang="ar">خ</span>', 'Нуннан кейін <span lang="ar">خ</span>'),
                ref: '101:8',
              },
            ],
          },
          {
            tone: 'idgham',
            name: t('Идгам', 'Идғам'),
            ar: 'إِدْغَام',
            letters: 'ي ن م و ل ر',
            gist: t('Слияние', 'Қосу'),
            text: t(
              'Нун сливается со следующей буквой. Перед ل и ر без гунны, перед остальными с гунной.',
              'Нун келесі әріпке қосылады. ل мен ر алдында ғуннасыз, қалғандарында ғуннамен.',
            ),
            examples: [
              {
                ar: '<mark>فَمَن يَعْمَلْ</mark> مِثْقَالَ ذَرَّةٍ',
                note: t('<span lang="ar">ي</span>: с гунной', '<span lang="ar">ي</span>: ғуннамен'),
                ref: '99:7',
              },
              {
                ar: 'وَلَمْ <mark>يَكُن لَّهُۥ</mark>',
                note: t('<span lang="ar">ل</span>: без гунны', '<span lang="ar">ل</span>: ғуннасыз'),
                ref: '112:4',
              },
            ],
          },
          {
            tone: 'iqlab',
            name: t('Икляб', 'Иқләб'),
            ar: 'إِقْلَاب',
            letters: 'ب',
            gist: t('Замена на мим', 'Мимге айналу'),
            text: t('Перед ب нун звучит как мим, с гунной.', 'ب алдында нун ғуннамен мим болып естіледі.'),
            examples: [
              {
                ar: 'إِلَّا <mark>مِنۢ بَعْدِ</mark>',
                note: t('Маленький мим над нун подсказывает', 'Нун үстіндегі кішкентай мим айтып тұр'),
                ref: '98:4',
              },
              { ar: 'كَلَّا <mark>لَيُنۢبَذَنَّ</mark>', note: t('То же правило внутри слова', 'Сол ереже сөз ішінде'), ref: '104:4' },
            ],
          },
          {
            tone: 'ikhfa',
            name: t('Ихфа', 'Ихфа'),
            ar: 'إِخْفَاء',
            letters: 'ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك',
            gist: t('Скрытие', 'Жасыру'),
            text: t('Нун прячется, остаётся гунна два счёта.', 'Нун жасырылып, екі санақ ғунна қалады.'),
            examples: [
              {
                ar: '<mark>مِن شَرِّ</mark> مَا خَلَقَ',
                note: t('После нун стоит <span lang="ar">ش</span>', 'Нуннан кейін <span lang="ar">ش</span>'),
                ref: '113:2',
              },
              {
                ar: 'إِنَّآ <mark>أَنزَلْنَٰهُ</mark>',
                note: t('После нун стоит <span lang="ar">ز</span>', 'Нуннан кейін <span lang="ar">ز</span>'),
                ref: '97:1',
              },
            ],
          },
        ],
      },
      { type: 'widget', name: 'nunLetterMap', params: { initialLetter: 'ر' } },
      {
        type: 'question',
        prompt: t('После нун стоит ر. Что делаем?', 'Нуннан кейін ر тұр. Не істейміз?'),
        options: [t('Читаем ясно', 'Анық оқимыз'), t('Сливаем', 'Қосамыз'), t('Прячем', 'Жасырамыз')],
        correct: 1,
        explanation: t('Верно: ر входит в буквы идгама.', 'Дұрыс: ر идғам әріптеріне жатады.'),
      },
    ],
  },
  {
    id: 'madd',
    name: t('Мадды', 'Мәдтер'),
    subtitle: t('Сколько тянуть и почему', 'Қанша созамыз және неге'),
    card: { glyph: 'آ' },
    carousel: { glyph: 'آ', quote: { ar: 'جَآءَ', ref: '110:1' } },
    blocks: [
      {
        type: 'summary',
        text: t(
          'Мадд — это когда звук тянется. Обычно на два счёта, а если сразу за долгим звуком идёт хамза или сукун, тянем дольше.',
          'Мәд — дыбысты созу. Әдетте екі санақ, ал созылыңқы дыбыстан кейін бірден хамза немесе сукун келсе, ұзағырақ созамыз.',
        ),
      },
      { type: 'caption', text: t('Сколько тянем, видно на полосках', 'Қанша созатынымыз жолақтан көрінеді') },
      {
        type: 'rules',
        items: [
          {
            tone: 'madd-natural',
            name: t('Естественный', 'Табиғи'),
            ar: 'مَدّ طَبِيعِيّ',
            gist: t('2 счёта', '2 санақ'),
            beats: { base: 2, extra: 0 },
            text: t('После долгого звука нет ни хамзы, ни сукуна.', 'Созылыңқы дыбыстан кейін хамза да, сукун да жоқ.'),
            examples: [{ ar: 'صِرَٰطَ <mark>ٱلَّذِينَ</mark>', note: t('Долгая «и»', 'Созылыңқы «и»'), ref: '1:7' }],
          },
          {
            tone: 'madd-muttasil',
            name: t('Слитный', 'Біріккен'),
            ar: 'مَدّ مُتَّصِل',
            gist: t('4–5 счётов', '4–5 санақ'),
            beats: { base: 4, extra: 1 },
            text: t('Хамза в том же слове.', 'Хамза сол сөздің ішінде.'),
            examples: [{ ar: 'إِذَا <mark>جَآءَ</mark> نَصْرُ ٱللَّهِ', note: t('Дальше хамза', 'Әрі қарай хамза'), ref: '110:1' }],
          },
          {
            tone: 'madd-munfasil',
            name: t('Раздельный', 'Бөлек'),
            ar: 'مَدّ مُنْفَصِل',
            gist: t('4–5 счётов', '4–5 санақ'),
            beats: { base: 4, extra: 1 },
            text: t('Хамза в начале следующего слова.', 'Хамза келесі сөздің басында.'),
            examples: [{ ar: '<mark>إِنَّآ أَعْطَيْنَٰكَ</mark> ٱلْكَوْثَرَ', note: t('Хамза уже в другом слове', 'Хамза басқа сөзде'), ref: '108:1' }],
          },
          {
            tone: 'madd-arid',
            name: t('Перед остановкой', 'Тоқтар алдында'),
            ar: 'مَدّ عَارِض',
            gist: t('2, 4 или 6 счётов', '2, 4 немесе 6 санақ'),
            beats: { base: 2, extra: 4 },
            text: t('Сукун появляется, потому что мы остановились.', 'Сукун тоқтағандықтан пайда болады.'),
            examples: [{ ar: 'رَبِّ <mark>ٱلْعَٰلَمِينَ</mark>', note: t('Останавливаемся на нун', 'Нунда тоқтаймыз'), ref: '1:2' }],
          },
          {
            tone: 'madd-lazim',
            name: t('Обязательный', 'Міндетті'),
            ar: 'مَدّ لَازِم',
            gist: t('6 счётов', '6 санақ'),
            beats: { base: 6, extra: 0 },
            text: t(
              'После долгого звука постоянный сукун, часто внутри шадды.',
              'Созылыңқы дыбыстан кейін тұрақты сукун, көбіне шәдда ішінде.',
            ),
            examples: [
              {
                ar: 'وَلَا <mark>ٱلضَّآلِّينَ</mark>',
                note: t('Дальше удвоенная <span lang="ar">ل</span>', 'Әрі қарай шәддалы <span lang="ar">ل</span>'),
                ref: '1:7',
              },
            ],
          },
        ],
      },
      {
        type: 'question',
        prompt: t('Что подсказывает, что тянуть нужно дольше двух счётов?', 'Екі санақтан ұзақ созу керегін не білдіреді?'),
        options: [t('Хамза или сукун', 'Хамза немесе сукун'), t('Длина слова', 'Сөздің ұзындығы'), t('Конец строки', 'Жолдың соңы')],
        correct: 0,
        explanation: t('Верно: смотрим, что идёт сразу после долгого звука.', 'Дұрыс: созылыңқы дыбыстан кейін не тұрғанына қараймыз.'),
      },
    ],
  },
  {
    id: 'qalqala',
    name: t('Калькаля', 'Қалқала'),
    subtitle: t('Пять букв, которые отскакивают', 'Серпілетін бес әріп'),
    card: { glyph: 'قطبجد' },
    carousel: { glyph: 'قطبجد', quote: { ar: 'ٱلْفَلَقِ', ref: '113:1' } },
    blocks: [
      {
        type: 'summary',
        text: t(
          'Пять букв не любят обрываться. Когда на них сукун, звук слегка отскакивает, как мячик от пола.',
          'Бес әріп кілт үзілгенді ұнатпайды. Сукунды болса, дыбыс еденге тиген доптай сәл серпіледі.',
        ),
      },
      { type: 'caption', text: t('Запомните эти пять букв', 'Осы бес әріпті есте сақтаңыз') },
      {
        type: 'letters',
        items: [
          { ar: 'ق', example: { ar: 'خَلَقْنَا', ref: '95:4' } },
          { ar: 'ط', example: { ar: 'أَطْعَمَهُم', ref: '106:4' } },
          { ar: 'ب', example: { ar: 'ٱلْأَبْتَرُ', ref: '108:3' } },
          { ar: 'ج', example: { ar: 'يَجْعَلْ', ref: '105:2' } },
          { ar: 'د', example: { ar: 'يَدْخُلُونَ', ref: '110:2' } },
        ],
      },
      {
        type: 'rules',
        items: [
          {
            tone: 'qalqala-sughra',
            name: t('Лёгкий отскок', 'Жеңіл серпіліс'),
            ar: 'صُغْرَىٰ',
            gist: t('Внутри слова', 'Сөз ішінде'),
            text: t('Буква с сукуном стоит в середине: отскок короткий.', 'Сукунды әріп ортада тұр: серпіліс қысқа.'),
            examples: [
              {
                ar: '<mark>يَدْخُلُونَ</mark> فِى دِينِ ٱللَّهِ',
                note: t('<span lang="ar">د</span> с сукуном', 'Сукунды <span lang="ar">د</span>'),
                ref: '110:2',
              },
            ],
          },
          {
            tone: 'qalqala-kubra',
            name: t('Слышнее', 'Айқынырақ'),
            ar: 'كُبْرَىٰ',
            gist: t('На остановке', 'Тоқтағанда'),
            text: t('Останавливаемся на букве калькаля: отскок заметнее.', 'Қалқала әрпінде тоқтаймыз: серпіліс айқынырақ.'),
            examples: [
              {
                ar: 'قُلْ أَعُوذُ بِرَبِّ <mark>ٱلْفَلَقِ</mark>',
                note: t('Остановка на <span lang="ar">ق</span>', '<span lang="ar">ق</span> әрпінде тоқтау'),
                ref: '113:1',
              },
              {
                ar: 'قُلْ هُوَ ٱللَّهُ <mark>أَحَدٌ</mark>',
                note: t('Остановка на <span lang="ar">د</span>', '<span lang="ar">د</span> әрпінде тоқтау'),
                ref: '112:1',
              },
            ],
          },
          {
            tone: 'qalqala-akbar',
            name: t('Самый сильный', 'Ең күшті'),
            ar: 'أَكْبَر',
            gist: t('На остановке, буква с шаддой', 'Тоқтағанда, шәддалы әріп'),
            text: t('Сначала задерживаемся на букве, потом отскок.', 'Әуелі әріпте кідіреміз, сосын серпіліс.'),
            examples: [
              {
                ar: 'تَبَّتْ يَدَآ أَبِى لَهَبٍ <mark>وَتَبَّ</mark>',
                note: t('Остановка на удвоенной <span lang="ar">ب</span>', 'Шәддалы <span lang="ar">ب</span> әрпінде тоқтау'),
                ref: '111:1',
              },
            ],
          },
        ],
      },
      {
        type: 'question',
        prompt: t('В какой букве бывает калькаля?', 'Қай әріпте қалқала болады?'),
        options: ['م', 'ط', 'ن'],
        correct: 1,
        explanation: t('Верно: ط одна из пяти букв.', 'Дұрыс: ط сол бес әріптің бірі.'),
      },
    ],
  },
  {
    id: 'mim',
    name: t('Мим с сукуном', 'Сукунды мим'),
    subtitle: t('Три правила с аятами', 'Аяттары бар үш ереже'),
    card: { glyph: 'مْ' },
    carousel: { glyph: 'مْ', quote: { ar: 'أَلَمْ تَرَ', ref: '105:1' } },
    blocks: [
      {
        type: 'summary',
        text: t(
          'У мима правил меньше, чем у нун. Смотрим, какая буква стоит после него: ب, ещё один م или любая другая.',
          'Мимнің ережелері нунға қарағанда аз. Одан кейін қай әріп тұрғанына қараймыз: ب, тағы бір م немесе басқа әріп.',
        ),
      },
      { type: 'caption', text: t('Всего три варианта', 'Бар болғаны үш жағдай') },
      {
        type: 'rules',
        items: [
          {
            tone: 'ikhfa',
            name: t('Ихфа', 'Ихфа'),
            ar: 'إِخْفَاء شَفَوِيّ',
            letters: 'ب',
            gist: t('Скрытие', 'Жасыру'),
            text: t('Мим прячем и держим гунну два счёта.', 'Мимді жасырып, ғуннаны екі санақ ұстаймыз.'),
            examples: [
              {
                ar: '<mark>تَرْمِيهِم بِحِجَارَةٍ</mark>',
                note: t('После мима стоит <span lang="ar">ب</span>', 'Мимнен кейін <span lang="ar">ب</span>'),
                ref: '105:4',
              },
            ],
          },
          {
            tone: 'idgham',
            name: t('Идгам', 'Идғам'),
            ar: 'إِدْغَام شَفَوِيّ',
            letters: 'م',
            gist: t('Слияние', 'Қосу'),
            text: t('Два мима сливаются в один, с гунной.', 'Екі мим ғуннамен бір мимге қосылады.'),
            examples: [
              {
                ar: 'ٱلَّذِىٓ <mark>أَطْعَمَهُم مِّن</mark> جُوعٍ',
                note: t('После мима ещё один <span lang="ar">م</span>', 'Мимнен кейін тағы бір <span lang="ar">م</span>'),
                ref: '106:4',
              },
            ],
          },
          {
            tone: 'izhar',
            name: t('Изхар', 'Изһар'),
            ar: 'إِظْهَار شَفَوِيّ',
            gist: t('Ясно: остальные 26 букв', 'Анық: қалған 26 әріп'),
            text: t('Мим слышно ясно, без задержки.', 'Мим кідіріссіз, анық естіледі.'),
            examples: [
              {
                ar: '<mark>أَلَمْ تَرَ</mark> كَيْفَ',
                note: t('После мима стоит <span lang="ar">ت</span>', 'Мимнен кейін <span lang="ar">ت</span>'),
                ref: '105:1',
              },
              {
                ar: '<mark>لَكُمْ دِينُكُمْ</mark>',
                note: t('После мима стоит <span lang="ar">د</span>', 'Мимнен кейін <span lang="ar">د</span>'),
                ref: '109:6',
              },
            ],
          },
        ],
      },
      {
        type: 'question',
        prompt: t('После мима с сукуном стоит ف. Что делаем?', 'Сукунды мимнен кейін ف тұр. Не істейміз?'),
        options: [t('Прячем', 'Жасырамыз'), t('Читаем ясно', 'Анық оқимыз'), t('Сливаем', 'Қосамыз')],
        correct: 1,
        explanation: t('Верно: ف не ب и не م, значит, изхар.', 'Дұрыс: ف әрпі ب да, م да емес, демек изһар.'),
      },
    ],
  },
  {
    id: 'allah',
    name: t('Слово «Аллаһ»', '«Аллаһ» сөзі'),
    subtitle: t('Когда лям твёрдый, а когда мягкий', 'Ләм қашан жуан, қашан жіңішке'),
    card: { glyph: 'ٱللَّه' },
    carousel: { glyph: 'ٱللَّه', quote: { ar: 'دِينِ ٱللَّهِ', ref: '110:2' } },
    blocks: [
      {
        type: 'summary',
        text: t(
          'Одно и то же имя звучит то твёрдо, то мягко. Подсказывает огласовка перед ним.',
          'Бір есім бірде жуан, бірде жіңішке айтылады. Алдындағы харакат айтып береді.',
        ),
      },
      { type: 'caption', text: t('Смотрим на звук перед словом', 'Сөздің алдындағы дыбысқа қараймыз') },
      {
        type: 'rules',
        items: [
          {
            tone: 'tafkhim',
            name: t('Твёрдый лям', 'Жуан ләм'),
            ar: 'تَفْخِيم',
            letters: 'ـَ ـُ',
            gist: t('Фатха или дамма', 'Фатха немесе дамма'),
            text: t('Перед словом «а» или «у»: лям твёрдый.', 'Сөздің алдында «а» немесе «у»: ләм жуан.'),
            examples: [
              { ar: 'قُلْ <mark>هُوَ ٱللَّهُ</mark> أَحَدٌ', note: t('Перед словом фатха', 'Алдында фатха'), ref: '112:1' },
              { ar: 'إِذَا جَآءَ <mark>نَصْرُ ٱللَّهِ</mark>', note: t('Перед словом дамма', 'Алдында дамма'), ref: '110:1' },
            ],
          },
          {
            tone: 'tarqiq',
            name: t('Мягкий лям', 'Жіңішке ләм'),
            ar: 'تَرْقِيق',
            letters: 'ـِ',
            gist: t('Кясра', 'Кәсра'),
            text: t('Перед словом «и»: лям мягкий.', 'Сөздің алдында «и»: ләм жіңішке.'),
            examples: [
              { ar: '<mark>بِسْمِ ٱللَّهِ</mark> ٱلرَّحْمَٰنِ', note: t('Перед словом кясра', 'Алдында кәсра'), ref: '1:1' },
              { ar: 'يَدْخُلُونَ فِى <mark>دِينِ ٱللَّهِ</mark>', note: t('Перед словом кясра', 'Алдында кәсра'), ref: '110:2' },
            ],
          },
        ],
      },
      {
        type: 'question',
        prompt: t('Как читается лям в لِلَّهِ?', 'لِلَّهِ дегендегі ләм қалай оқылады?'),
        options: [t('Твёрдо', 'Жуан'), t('Мягко', 'Жіңішке'), t('Не читается', 'Оқылмайды')],
        correct: 1,
        explanation: t('Верно: перед словом стоит кясра.', 'Дұрыс: сөздің алдында кәсра тұр.'),
      },
    ],
  },
  {
    id: 'waqf',
    name: t('Остановки', 'Тоқтау белгілері'),
    subtitle: t('Где остановиться, чтобы не разорвать смысл', 'Мағынаны бұзбай қай жерде тоқтаймыз'),
    card: { glyph: 'ج صلى' },
    carousel: { glyph: 'ج صلى', quote: { ar: 'وَٱسْتَغْفِرْهُ ۚ', ref: '110:3' } },
    blocks: [
      {
        type: 'summary',
        text: t(
          'Маленькие знаки над строкой подсказывают, где перевести дыхание, чтобы не разорвать смысл.',
          'Жол үстіндегі кішкентай белгілер мағынаны бұзбай, қай жерде тыныс алуды айтып береді.',
        ),
      },
      { type: 'caption', text: t('Пять знаков мадинского мусхафа', 'Мәдина мұсхафының бес белгісі') },
      {
        type: 'entries',
        items: [
          {
            label: t('Остановиться нужно', 'Тоқтау керек'),
            ar: 'م',
            text: t('Если продолжить, смысл может исказиться', 'Жалғастырса, мағына бұзылуы мүмкін'),
          },
          { label: t('Лучше остановиться', 'Тоқтаған жақсы'), ar: 'قلى', text: t('Но продолжить можно', 'Бірақ жалғастыруға болады') },
          {
            label: t('На выбор', 'Таңдау бойынша'),
            ar: 'ج',
            text: t('Можно и остановиться, и продолжить', 'Тоқтауға да, жалғастыруға да болады'),
          },
          { label: t('Лучше продолжить', 'Жалғастырған жақсы'), ar: 'صلى', text: t('Но остановиться можно', 'Бірақ тоқтауға болады') },
          {
            label: t('Читаем дальше', 'Әрі оқимыз'),
            ar: 'لا',
            text: t('Останавливаться нельзя: фраза не закончена', 'Тоқтауға болмайды: сөйлем аяқталған жоқ'),
          },
        ],
      },
      {
        type: 'examples',
        items: [
          {
            ar: '<mark>وَٱسْتَغْفِرْهُ ۚ</mark> إِنَّهُۥ',
            note: t(
              'Над строкой знак <span lang="ar">ج</span>: остановка на выбор',
              'Жол үстінде <span lang="ar">ج</span> белгісі: таңдау бойынша',
            ),
            ref: '110:3',
          },
          {
            ar: 'قُلْ هُوَ ٱللَّهُ <mark>أَحَدٌ</mark>',
            note: t(
              'Останавливаемся: танвин уходит, на <span lang="ar">د</span> лёгкий отскок',
              'Тоқтаймыз: тәнуин түседі, <span lang="ar">د</span> әрпінде жеңіл серпіліс',
            ),
            ref: '112:1',
          },
          {
            ar: 'فِى دِينِ ٱللَّهِ <mark>أَفْوَاجًا</mark>',
            note: t(
              'Останавливаемся на танвине с фатхой: тянем <b>а</b> два счёта',
              'Фатхалы тәнуинде тоқтаймыз: <b>а</b> дыбысын екі санақ созамыз',
            ),
            ref: '110:2',
          },
        ],
      },
      {
        type: 'question',
        prompt: t('Над словом стоит لا. Что это значит?', 'Сөз үстінде لا тұр. Бұл нені білдіреді?'),
        options: [
          t('Здесь конец аята', 'Бұл аяттың соңы'),
          t('Здесь не останавливаемся', 'Мұнда тоқтамаймыз'),
          t('Здесь тянем дольше', 'Мұнда ұзағырақ созамыз'),
        ],
        correct: 1,
        explanation: t('Верно: мысль ещё не закончена.', 'Дұрыс: ой әлі аяқталған жоқ.'),
      },
    ],
  },
  {
    id: 'sifat',
    name: t('Сыфаты букв', 'Әріп сипаттары'),
    subtitle: t('Твёрдые, свистящие, с выдохом', 'Жуан, ысқырықты, демді әріптер'),
    card: { glyph: 'ص س' },
    carousel: { glyph: 'ص س', quote: { ar: 'صِرَٰطَ', ref: '1:7' } },
    blocks: [
      {
        type: 'summary',
        text: t(
          'Махрадж отвечает на вопрос «откуда звук», а сыфат — «какой он»: твёрдый, свистящий, с выдохом или без.',
          'Махраж «дыбыс қайдан» деген сұраққа жауап береді, ал сипат «ол қандай» дегенге: жуан, ысқырықты, деммен немесе демсіз.',
        ),
      },
      { type: 'caption', text: t('Четыре сыфата, которые слышно сразу', 'Бірден естілетін төрт сипат') },
      {
        type: 'entries',
        items: [
          {
            label: t('Истиғля', 'Истиғла'),
            ar: 'خ ص ض غ ط ق ظ',
            text: t('Корень языка поднимается, буква твёрдая', 'Тілдің түбі көтеріледі, әріп жуан'),
          },
          { label: t('Хамс', 'Һамс'), ar: 'ف ح ث ه ش خ ص س ك ت', text: t('Вместе со звуком слышен выдох', 'Дыбыспен бірге дем естіледі') },
          {
            label: t('Шидда', 'Шидда'),
            ar: 'أ ج د ق ط ب ك ت',
            text: t('Звук останавливается, тянуть его нельзя', 'Дыбыс тоқтайды, оны созуға болмайды'),
          },
          { label: t('Сафир', 'Сафир'), ar: 'ص ز س', text: t('Слышен лёгкий свист', 'Жеңіл ысқырық естіледі') },
        ],
      },
      {
        type: 'examples',
        items: [
          {
            ar: '<mark>صِرَٰطَ</mark> ٱلَّذِينَ',
            note: t(
              '<span lang="ar">ص</span> и <span lang="ar">ط</span>: твёрдые',
              '<span lang="ar">ص</span> және <span lang="ar">ط</span>: жуан',
            ),
            ref: '1:7',
          },
          {
            ar: 'قُلْ أَعُوذُ بِرَبِّ <mark>ٱلنَّاسِ</mark>',
            note: t('<span lang="ar">س</span>: свист и выдох, звук мягкий', '<span lang="ar">س</span>: ысқырық пен дем, дыбыс жіңішке'),
            ref: '114:1',
          },
          {
            ar: 'مِن شَرِّ مَا <mark>خَلَقَ</mark>',
            note: t(
              '<span lang="ar">خ</span> и <span lang="ar">ق</span> твёрдые, <span lang="ar">ل</span> между ними мягкая',
              '<span lang="ar">خ</span> мен <span lang="ar">ق</span> жуан, арасындағы <span lang="ar">ل</span> жіңішке',
            ),
            ref: '113:2',
          },
        ],
      },
      {
        type: 'question',
        prompt: t('Какая буква всегда твёрдая?', 'Қай әріп әрқашан жуан?'),
        options: ['س', 'ص', 'ه'],
        correct: 1,
        explanation: t('Верно: ص входит в семь букв истиғля.', 'Дұрыс: ص истиғланың жеті әрпіне кіреді.'),
      },
    ],
  },
  {
    id: 'joining',
    name: t('Соединение букв', 'Әріптерді қосу'),
    subtitle: t('Четыре формы и шесть особенных букв', 'Төрт пішін және алты ерекше әріп'),
    card: { glyph: 'ـعـ' },
    carousel: { glyph: 'ـعـ', quote: { ar: 'نَعْبُدُ', ref: '1:5' } },
    blocks: [
      {
        type: 'summary',
        text: t(
          'В слове буквы держатся за руки и немного меняют форму. Но шесть букв не подают руку следующей.',
          'Сөз ішінде әріптер қол ұстасып, пішінін сәл өзгертеді. Бірақ алты әріп келесісіне қол созбайды.',
        ),
      },
      { type: 'caption', text: t('Отдельно, в начале, в середине и в конце', 'Жеке, басында, ортасында және соңында') },
      {
        type: 'entries',
        items: [
          { letter: 'ب', ar: 'ب  بـ  ـبـ  ـب', text: t('Основа та же, точка снизу остаётся', 'Негізі сол қалпы, астындағы нүкте қалады') },
          { letter: 'ع', ar: 'ع  عـ  ـعـ  ـع', text: t('В середине становится похожа на узелок', 'Ортасында түйінге ұқсайды') },
          {
            label: t('Не соединяются дальше', 'Әрі қарай қосылмайды'),
            ar: 'ا د ذ ر ز و',
            text: t('После них новая буква пишется заново', 'Олардан кейінгі әріп қайтадан басталады'),
          },
        ],
      },
      {
        type: 'examples',
        items: [
          {
            ar: 'إِيَّاكَ <mark>نَعْبُدُ</mark>',
            note: t('ن ع ب د: все четыре соединены подряд', 'ن ع ب د: төртеуі де қатар қосылған'),
            ref: '1:5',
          },
          {
            ar: '<mark>رَبِّ</mark> ٱلْعَٰلَمِينَ',
            note: t(
              '<span lang="ar">ر</span> не соединяется с <span lang="ar">ب</span>',
              '<span lang="ar">ر</span> әрпі <span lang="ar">ب</span> әрпіне қосылмайды',
            ),
            ref: '1:2',
          },
          {
            ar: '<mark>ٱلْحَمْدُ</mark> لِلَّهِ',
            note: t(
              '<span lang="ar">ا</span> стоит отдельно, дальше цепочка ل ح م د',
              '<span lang="ar">ا</span> бөлек тұр, әрі қарай ل ح م د тізбегі',
            ),
            ref: '1:2',
          },
        ],
      },
      {
        type: 'question',
        prompt: t('Какая буква не соединяется со следующей?', 'Қай әріп келесісіне қосылмайды?'),
        options: ['ب', 'ر', 'س'],
        correct: 1,
        explanation: t('Верно: ر одна из шести таких букв.', 'Дұрыс: ر сондай алты әріптің бірі.'),
      },
    ],
  },
  {
    id: 'mistakes',
    name: t('Частые ошибки', 'Жиі кететін қателер'),
    subtitle: t('Пять замен, которые меняют слово', 'Сөзді өзгертетін бес алмасу'),
    card: { glyph: 'ق ≠ ك' },
    carousel: { glyph: 'ق ≠ ك', quote: { ar: 'ٱلصِّرَٰطَ', ref: '1:6' } },
    blocks: [
      {
        type: 'summary',
        text: t(
          'Чаще всего мы заменяем арабский звук похожим родным. Для нас разница мала, а слово становится другим.',
          'Көбіне араб дыбысын ана тіліміздегі ұқсас дыбыспен алмастырамыз. Бізге айырмасы аз, ал сөз өзгеріп кетеді.',
        ),
      },
      { type: 'caption', text: t('Справа верная буква, слева частая замена', 'Оң жақта дұрыс әріп, сол жақта жиі алмасатыны') },
      {
        type: 'entries',
        items: [
          { ar: 'ح ≠ ه', text: t('Ха из середины горла, чистая и сухая', 'Ха тамақтың ортасынан, таза әрі құрғақ') },
          { ar: 'ق ≠ ك', text: t('Қоф глубже и твёрже', 'Қоф тереңірек әрі жуанырақ') },
          { ar: 'ص ≠ س', text: t('Сод твёрдый, син мягкий', 'Сод жуан, син жіңішке') },
          { ar: 'ط ≠ ت', text: t('Та твёрдая, без выдоха', 'Жуан та, демсіз') },
          { ar: 'ذ ≠ ز', text: t('Кончик языка между зубами, без свиста', 'Тілдің ұшы тістің арасында, ысқырықсыз') },
        ],
      },
      {
        type: 'examples',
        items: [
          {
            ar: '<mark>قُلْ</mark> هُوَ ٱللَّهُ أَحَدٌ',
            note: t(
              '<span lang="ar">ق</span>: «скажи». Если прочитать <span lang="ar">ك</span>, выйдет «ешь»',
              '<span lang="ar">ق</span>: «айт». <span lang="ar">ك</span> деп оқысақ, «же» болып шығады',
            ),
            ref: '112:1',
          },
          { ar: '<mark>ٱلْحَمْدُ</mark> لِلَّهِ', note: t('<span lang="ar">ح</span>, а не ه', 'ه емес, <span lang="ar">ح</span>'), ref: '1:2' },
          {
            ar: 'ٱهْدِنَا <mark>ٱلصِّرَٰطَ</mark>',
            note: t(
              '<span lang="ar">ص</span> и <span lang="ar">ط</span> держим твёрдыми до конца',
              '<span lang="ar">ص</span> мен <span lang="ar">ط</span> соңына дейін жуан',
            ),
            ref: '1:6',
          },
        ],
      },
      {
        type: 'question',
        prompt: t('Чем ق отличается от ك?', 'ق әрпінің ك әрпінен айырмасы неде?'),
        options: [t('Глубже и твёрже', 'Тереңірек әрі жуанырақ'), t('Короче', 'Қысқарақ'), t('Ничем', 'Айырмасы жоқ')],
        correct: 0,
        explanation: t('Верно: ق рождается у самого корня языка.', 'Дұрыс: ق тілдің ең түбінен шығады.'),
      },
    ],
  },
];

export const lessonGroups = () => [
  { title: t('Буквы и звуки', 'Әріптер мен дыбыстар'), lessons: ['makhraj', 'sifat', 'joining', 'mistakes'] },
  { title: t('Правила таджвида', 'Тәжуид ережелері'), lessons: ['nun', 'mim', 'madd', 'qalqala', 'allah', 'waqf'] },
];

export const labels = () => ({
  bodyHeading: t('Разбор темы', 'Тақырыпты талдау'),
  plainWords: t('Простыми словами', 'Қарапайым тілмен'),
  inQuran: t('Сразу в Коране', 'Бірден Құраннан'),
  selfCheck: t('Проверьте себя', 'Өзіңізді тексеріңіз'),
  tryAgain: t('Почти. Посмотрите объяснение выше и попробуйте ещё раз.', 'Сәл қалды. Жоғарыдағы түсіндірмені қарап, қайта көріңіз.'),
  quran: t('Коран', 'Құран'),
  open: t('Открыть', 'Ашу'),
  openTopic: t('Открыть тему', 'Тақырыпты ашу'),
});

export const carousel = () => ({
  title: t('Загляните в урок', 'Сабаққа көз салыңыз'),
  lead: t('Десять тем, как их разбирает устаза.', 'Ұстаз талдайтын он тақырып.'),
  ariaLabel: t('Темы уроков', 'Сабақ тақырыптары'),
  open: t('Открыть тему', 'Тақырыпты ашу'),
  prev: t('Предыдущая тема', 'Алдыңғы тақырып'),
  next: t('Следующая тема', 'Келесі тақырып'),
});

export const lessonsBlock = () => ({
  title: t('Занимаемся онлайн, <em>на живом видеосозвоне</em>', 'Сабақ онлайн, <em>тікелей бейнеқоңырауда</em> өтеді'),
  lead: t(
    'Это не записанный курс. Вы читаете вслух, устаза слушает и поправляет сразу.',
    'Бұл жазып қойылған курс емес. Сіз дауыстап оқисыз, ұстаз тыңдап, бірден түзетеді.',
  ),
  steps: [
    {
      title: t('Подключаетесь к уроку', 'Сабаққа қосыласыз'),
      text: t('По ссылке, с телефона, айпада или ноутбука.', 'Сілтемемен, телефоннан, айпадтан немесе ноутбуктен.'),
    },
    {
      title: t('Читаете вслух', 'Дауыстап оқисыз'),
      text: t('Устаза слушает и поправляет ошибки сразу.', 'Ұстаз тыңдап, қателерді бірден түзетеді.'),
    },
    {
      title: t('Получаете материалы', 'Материал аласыз'),
      text: t('Страницы темы и домашнее задание остаются у вас.', 'Тақырып беттері мен үй тапсырмасы өзіңізде қалады.'),
    },
  ],
  examplesTitle: t('Примеры из уроков', 'Сабақтардан мысалдар'),
  featuredLesson: 'makhraj',
  indexCard: {
    to: 'topics',
    title: t('Правила таджвида', 'Тәжуид ережелері'),
    text: t('Шесть тем простыми словами, с аятами', 'Аяттармен, қарапайым тілмен алты тақырып'),
    open: t('Открыть', 'Ашу'),
    ar: 'تَجْوِيد',
  },
});
