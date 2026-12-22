/*
 * Tajweed rules shown with colours in the old site, and the "letter after nun" map.
 *
 * What lived in the old file and where it is now
 * - The numbered rule lists (name, Arabic name, letters, key phrase, explanation, ayah examples) are lesson content: they are the
 *   `rules` blocks of lessons.js. Each rule carries a semantic `tone` key instead of a colour:
 *     izhar, idgham, iqlab, ikhfa            nun / mim sakinah rules
 *     madd-natural, madd-muttasil, madd-munfasil, madd-arid, madd-lazim     the five madd kinds
 *     qalqala-sughra, qalqala-kubra, qalqala-akbar                          the three qalqala strengths
 *     tafkhim, tarqiq                        heavy and light lam in the word of Allah
 *   The same tone key (izhar, idgham, ikhfa) is used for the same rule in the nun and the mim lessons, as the old colours were.
 * - The beat bars of madd rules are the `beats` field of a rule in lessons.js: { base, extra }.
 * - The "Коран, 1:2" reference prefix is refLabel(); an ayah reference is the string 'surah:ayah'.
 *
 * Exports
 *   refLabel() -> string       the word before an ayah reference: "<refLabel()>, <ref>"
 *   nunLetterMap() -> {
 *     title, hint,             heading and one-line instruction of the widget
 *     sentence: { before, after, end },   the answer line reads: before + ' ' + letter + after + rule.text + end
 *     defaultLetter,           Arabic letter selected on load
 *     rules: [{ id, tone, name, text }],  the five outcomes; `tone` as above, `text` is a clause that completes the answer line
 *     letters: [{ ar, rule, example: { ar, ref } }]   28 letters that can follow nun; `rule` is a rules[].id;
 *                                         example.ar is a Quranic word in which that letter follows nun (written without <mark>)
 *   }
 *   Note: the old code called the five outcomes by position; here they are named: 'izhar', 'idgham-ghunna', 'idgham-no-ghunna', 'iqlab',
 *   'ikhfa'. The first two idgham outcomes share the tone 'idgham'.
 */
import { t } from '../i18n.js';

export const refLabel = () => t('Коран', 'Құран');

export const nunLetterMap = () => ({
  title: t('Какая буква после нун, такое и правило', 'Нуннан кейін қай әріп тұрса, ереже де сол'),
  hint: t('Нажмите на букву и увидите правило и слово из Корана.', 'Әріпті басыңыз: ереже мен Құраннан алынған сөз шығады.'),
  sentence: { before: t('После нун стоит', 'Нуннан кейін'), after: t(': ', ' тұр: '), end: '.' },
  defaultLetter: 'ر',
  rules: [
    { id: 'izhar', tone: 'izhar', name: t('Изхар', 'Изһар'), text: t('читаем нун ясно', 'нунды анық оқимыз') },
    {
      id: 'idgham-ghunna',
      tone: 'idgham',
      name: t('Идгам с гунной', 'Ғуннамен идғам'),
      text: t('сливаем и держим гунну', 'қосып, ғуннаны ұстаймыз'),
    },
    { id: 'idgham-no-ghunna', tone: 'idgham', name: t('Идгам без гунны', 'Ғуннасыз идғам'), text: t('сливаем полностью', 'толық қосамыз') },
    { id: 'iqlab', tone: 'iqlab', name: t('Икляб', 'Иқләб'), text: t('нун звучит как мим', 'нун мим болып естіледі') },
    { id: 'ikhfa', tone: 'ikhfa', name: t('Ихфа', 'Ихфа'), text: t('прячем нун, остаётся гунна', 'нунды жасырамыз, ғунна қалады') },
  ],
  letters: [
    { ar: 'ء', rule: 'izhar', example: { ar: 'مَنْ أُوتِىَ', ref: '84:7' } },
    { ar: 'ب', rule: 'iqlab', example: { ar: 'مِنۢ بَعْدِ', ref: '98:4' } },
    { ar: 'ت', rule: 'ikhfa', example: { ar: 'أَنتُمْ', ref: '109:3' } },
    { ar: 'ث', rule: 'ikhfa', example: { ar: 'مَن ثَقُلَتْ', ref: '101:6' } },
    { ar: 'ج', rule: 'ikhfa', example: { ar: 'مِّن جُوعٍ', ref: '106:4' } },
    { ar: 'ح', rule: 'izhar', example: { ar: 'وَٱنْحَرْ', ref: '108:2' } },
    { ar: 'خ', rule: 'izhar', example: { ar: 'مَنْ خَفَّتْ', ref: '101:8' } },
    { ar: 'د', rule: 'ikhfa', example: { ar: 'عِندَ', ref: '98:8' } },
    { ar: 'ذ', rule: 'ikhfa', example: { ar: 'مُنذِرُ', ref: '79:45' } },
    { ar: 'ر', rule: 'idgham-no-ghunna', example: { ar: 'مِّن رَّبِّكَ', ref: '78:36' } },
    { ar: 'ز', rule: 'ikhfa', example: { ar: 'أَنزَلْنَٰهُ', ref: '97:1' } },
    { ar: 'س', rule: 'ikhfa', example: { ar: 'ٱلْإِنسَٰنَ', ref: '95:4' } },
    { ar: 'ش', rule: 'ikhfa', example: { ar: 'مِن شَرِّ', ref: '113:2' } },
    { ar: 'ص', rule: 'ikhfa', example: { ar: 'فَٱنصَبْ', ref: '94:7' } },
    { ar: 'ض', rule: 'ikhfa', example: { ar: 'مِن ضَرِيعٍ', ref: '88:6' } },
    { ar: 'ط', rule: 'ikhfa', example: { ar: 'عَن طَبَقٍ', ref: '84:19' } },
    { ar: 'ظ', rule: 'ikhfa', example: { ar: 'يَنظُرُونَ', ref: '88:17' } },
    { ar: 'ع', rule: 'izhar', example: { ar: 'أَنْعَمْتَ', ref: '1:7' } },
    { ar: 'غ', rule: 'izhar', example: { ar: 'مِّنْ غِلٍّ', ref: '7:43' } },
    { ar: 'ف', rule: 'ikhfa', example: { ar: 'يُنفَخُ', ref: '78:18' } },
    { ar: 'ق', rule: 'ikhfa', example: { ar: 'أَنقَضَ', ref: '94:3' } },
    { ar: 'ك', rule: 'ikhfa', example: { ar: 'عَنكَ', ref: '94:2' } },
    { ar: 'ل', rule: 'idgham-no-ghunna', example: { ar: 'يَكُن لَّهُۥ', ref: '112:4' } },
    { ar: 'م', rule: 'idgham-ghunna', example: { ar: 'مِن مَّآءٍ', ref: '86:6' } },
    { ar: 'ن', rule: 'idgham-ghunna', example: { ar: 'مِن نِّعْمَةٍ', ref: '92:19' } },
    { ar: 'ه', rule: 'izhar', example: { ar: 'عَنْهُ', ref: '98:8' } },
    { ar: 'و', rule: 'idgham-ghunna', example: { ar: 'مِن وَرَآئِهِم', ref: '85:20' } },
    { ar: 'ي', rule: 'idgham-ghunna', example: { ar: 'فَمَن يَعْمَلْ', ref: '99:7' } },
  ],
});
