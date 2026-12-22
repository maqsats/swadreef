/* Names of the surahs and letters in Russian and Kazakh. The numbers and ids are those of academy/core/quran.js. */
import { getLang } from '../../site/js/i18n.js';
import { AYAHS, LETTERS } from '../core/quran.js';

const lines = (s) => s.trim().split('\n').map((x) => x.split('|').map((y) => y.trim())); // prettier-ignore

const SURAHS = lines(`
Аль-Фатиха | Фатиха | الفاتحة
Аль-Бакара | Бақара | البقرة
Аль Имран | Әли Имран | آل عمران
Ан-Ниса | Ниса | النساء
Аль-Маида | Мәида | المائدة
Аль-Анам | Әнғам | الأنعام
Аль-Араф | Ағраф | الأعراف
Аль-Анфаль | Әнфал | الأنفال
Ат-Тауба | Тәубе | التوبة
Юнус | Жүніс | يونس
Худ | Һұд | هود
Юсуф | Жүсіп | يوسف
Ар-Раад | Рағыд | الرعد
Ибрахим | Ибраһим | إبراهيم
Аль-Хиджр | Хижр | الحجر
Ан-Нахль | Нахыл | النحل
Аль-Исра | Исра | الإسراء
Аль-Кахф | Кәһф | الكهف
Марьям | Мәриям | مريم
Та Ха | Та Һа | طه
Аль-Анбия | Әнбия | الأنبياء
Аль-Хадж | Хаж | الحج
Аль-Муминун | Мүминун | المؤمنون
Ан-Нур | Нұр | النور
Аль-Фуркан | Фұрқан | الفرقان
Аш-Шуара | Шұғара | الشعراء
Ан-Намль | Нәміл | النمل
Аль-Касас | Қасас | القصص
Аль-Анкабут | Ғанкәбут | العنكبوت
Ар-Рум | Рұм | الروم
Лукман | Лұқман | لقمان
Ас-Саджда | Сәжде | السجدة
Аль-Ахзаб | Ахзаб | الأحزاب
Саба | Сәба | سبأ
Фатир | Фатыр | فاطر
Ясин | Ясин | يس
Ас-Саффат | Саффат | الصافات
Сад | Сад | ص
Аз-Зумар | Зүмәр | الزمر
Гафир | Ғафыр | غافر
Фуссилят | Фуссиләт | فصلت
Аш-Шура | Шура | الشورى
Аз-Зухруф | Зұхрұф | الزخرف
Ад-Духан | Дұхан | الدخان
Аль-Джасия | Жәсия | الجاثية
Аль-Ахкаф | Ахқаф | الأحقاف
Мухаммад | Мұхаммед | محمد
Аль-Фатх | Фатх | الفتح
Аль-Худжурат | Хұжурат | الحجرات
Каф | Қаф | ق
Аз-Зарият | Зарият | الذاريات
Ат-Тур | Тұр | الطور
Ан-Наджм | Нәжім | النجم
Аль-Камар | Қамар | القمر
Ар-Рахман | Рахман | الرحمن
Аль-Вакиа | Уақиға | الواقعة
Аль-Хадид | Хадид | الحديد
Аль-Муджадила | Мүжәдәлә | المجادلة
Аль-Хашр | Хашыр | الحشر
Аль-Мумтахана | Мүмтәхинә | الممتحنة
Ас-Сафф | Саф | الصف
Аль-Джумуа | Жұма | الجمعة
Аль-Мунафикун | Мұнафиқун | المنافقون
Ат-Тагабун | Тағабұн | التغابن
Ат-Таляк | Талақ | الطلاق
Ат-Тахрим | Тахрим | التحريم
Аль-Мульк | Мүлік | الملك
Аль-Калям | Қалам | القلم
Аль-Хакка | Хаққа | الحاقة
Аль-Мааридж | Мағариж | المعارج
Нух | Нұх | نوح
Аль-Джинн | Жын | الجن
Аль-Муззаммиль | Мүззәммил | المزمل
Аль-Муддассир | Мүддәссир | المدثر
Аль-Кияма | Қиямет | القيامة
Аль-Инсан | Инсан | الإنسان
Аль-Мурсалят | Мурсәлат | المرسلات
Ан-Наба | Нәбә | النبأ
Ан-Назиат | Назиғат | النازعات
Абаса | Ғабаса | عبس
Ат-Таквир | Тәкуир | التكوير
Аль-Инфитар | Инфитар | الانفطار
Аль-Мутаффифин | Мутаффифин | المطففين
Аль-Иншикак | Иншиқақ | الانشقاق
Аль-Бурудж | Бүруж | البروج
Ат-Тарик | Тариқ | الطارق
Аль-Аля | Ағлә | الأعلى
Аль-Гашия | Ғашия | الغاشية
Аль-Фаджр | Фәжір | الفجر
Аль-Балад | Бәләд | البلد
Аш-Шамс | Шәмс | الشمس
Аль-Лейль | Ләйл | الليل
Ад-Духа | Духа | الضحى
Аш-Шарх | Шарх | الشرح
Ат-Тин | Тин | التين
Аль-Алак | Ғалақ | العلق
Аль-Кадр | Қадір | القدر
Аль-Баййина | Бәйинә | البينة
Аз-Зальзаля | Зілзәлә | الزلزلة
Аль-Адият | Ғадият | العاديات
Аль-Кариа | Қариға | القارعة
Ат-Такасур | Тәкәсур | التكاثر
Аль-Аср | Ғаср | العصر
Аль-Хумаза | Һұмәзә | الهمزة
Аль-Филь | Фил | الفيل
Курайш | Құрайыш | قريش
Аль-Маун | Мағун | الماعون
Аль-Каусар | Кәусар | الكوثر
Аль-Кафирун | Кәфирун | الكافرون
Ан-Наср | Насыр | النصر
Аль-Масад | Мәсәд | المسد
Аль-Ихлас | Ықылас | الإخلاص
Аль-Фаляк | Фалақ | الفلق
Ан-Нас | Нас | الناس
`).map(([ru, kk, ar], i) => ({ n: i + 1, ru, kk, ar, ayahs: AYAHS[i] }));

export const surah = (n) => SURAHS[n - 1];
export const surahName = (n) => surah(n)[getLang()];
/** In the order they are usually learned: the first one, then from the short ones at the end to the long ones. */
const ORDER = [SURAHS[0], ...SURAHS.slice(1).reverse()];
/* Kazakh letters are often typed with a Russian keyboard */
const TYPED = { ё: 'е', ә: 'а', і: 'и', ң: 'н', ғ: 'г', ү: 'у', ұ: 'у', қ: 'к', ө: 'о', һ: 'х' };
/* names are heard, so what sounds the same is the same: Йасин is Ясин, Мулк is Мульк, and hamza is seldom typed */
const plain = (s) =>
  s
    .toLowerCase()
    .replace(/[ёәіңғүұқөһ]/g, (c) => TYPED[c])
    .replace(/й?а/g, 'а')
    .replace(/я/g, 'а')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 0x660)
    .replace(/[ьъ]|[^\p{L}\d]/gu, '');
export const findSurahs = (words) => {
  const what = plain(words);
  if (!what) return ORDER;
  const number = /^(?:сура|суре)?0*(\d+)$/.exec(what)?.[1];
  if (number) return ORDER.filter((s) => String(s.n).startsWith(number)).sort((a, b) => a.n - b.n);
  return ORDER.filter((s) => [s.ru, s.kk, s.ar].some((name) => plain(name).includes(what)));
};

/* The letter, its name, the point it is articulated from (see content/makhraj.js of the site), and letters it is taken for */
const ABOUT = Object.fromEntries(
  lines(`
alif | ا | алиф | әлиф | 0 | hamza lam waw
ba | ب | ба | бә | 15 | ta tha noon ya
ta | ت | та | тә | 11 | tah tha ba dal
tha | ث | са | сә | 13 | seen ta sad ba
jeem | ج | джим | жим | 6 | hah khah sheen
hah | ح | ха | ха | 2 | khah ha jeem ain
khah | خ | хо | хо | 3 | hah ghain jeem
dal | د | даль | дәл | 11 | dhal ta ra dad
dhal | ذ | заль | зәл | 13 | dal zay zah
ra | ر | ро | ра | 10 | zay waw lam
zay | ز | зай | зәй | 12 | ra dhal seen
seen | س | син | син | 12 | sheen sad tha
sheen | ش | шин | шин | 6 | seen jeem sad
sad | ص | сод | сад | 12 | seen dad tah
dad | ض | дод | дад | 7 | sad zah dal tah
tah | ط | то | та | 11 | zah ta sad
zah | ظ | зо | за | 13 | tah dhal dad zay
ain | ع | айн | айн | 2 | ghain hamza hah
ghain | غ | гайн | ғайн | 3 | ain khah fa
fa | ف | фа | фә | 14 | qaf waw ghain
qaf | ق | қоф | қоф | 4 | kaf fa ghain
kaf | ك | кяф | кәф | 5 | qaf lam
lam | ل | лям | ләм | 8 | alif kaf noon
meem | م | мим | мим | 15 | noon waw ba
noon | ن | нун | нун | 9 | ba meem lam ya
ha | ه | hа | һә | 1 | hah hamza khah
waw | و | вав | уау | 15 | ra fa meem qaf
ya | ي | йа | йә | 6 | ba noon ta
hamza | ء | хамза | һәмза | 1 | alif ain ha
`).map(([id, char, ru, kk, point, like]) => [id, { id, char, ru, kk, point: Number(point), like: like.split(' ') }]),
);
export const letters = LETTERS.map((id) => ABOUT[id]);
export const letter = (id) => ABOUT[id];
export const letterName = (l) => l[getLang()];
/* These are not joined to the letter after them */
const ALONE = ['alif', 'dal', 'dhal', 'ra', 'zay', 'waw'];
/** How a letter looks inside a word: [glyph, 'start' | 'middle' | 'end']. */
export const joined = (l) => {
  if (l.id === 'hamza') return [];
  const end = ['\u0640' + l.char, 'end'];
  return ALONE.includes(l.id) ? [end] : [[l.char + '\u0640', 'start'], ['\u0640' + l.char + '\u0640', 'middle'], end];
};
