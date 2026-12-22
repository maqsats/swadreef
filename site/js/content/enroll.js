/*
 * Enrolment ("Записаться"): the request form, the WhatsApp message, the result block and the lesson time-slot
 * picker. Content only, no markup. Interpolates DATA (phone, prices, instagram, free slots) from ./site.js.
 *
 * ---- The form (route 'contact', and the picker on the home page) -------------------------------------------
 * Questions in order: 1 programme (radio), 2 format (radio), 3 language of lessons (radio), 4 time (the picker
 * for individual lessons, one free-text field for groups), 5 contacts (name, phone/Instagram). The numbers 1-5
 * are only the order. Defaults: programme = 'Помогите выбрать' (index 2), format = 'Пока не знаю' (index 2),
 * language = Russian when the site is in Russian and Kazakh when it is in Kazakh, until the visitor picks one.
 * Radio values are the option indexes. Choosing a time slot automatically sets the format to 'Индивидуально'.
 * CTA buttons elsewhere preselect with "<programme>,<format>" (programme -1 = keep, 2 = 'help me choose';
 * on a programme's own page 'help me choose' becomes that programme).
 *
 * Exports (all functions, language resolved at call time):
 *   programOptions(names) -> [names[0], names[1], 'Помогите выбрать']; names are the titles of the first two
 *                            programmes in the programmes content (v1: 'Таджвид с нуля', 'Тасхих')
 *   formatOptions()       -> ['Индивидуально', 'В группе', 'Пока не знаю']   (index 0 = individual, 1 = group)
 *   languageOptions()     -> ['Русский', 'Казахский']
 *   enrollForm()          -> { questions: { program, format, language, time }, contactTitle,
 *                              fields: { name, contact }: { label, placeholder },
 *                              direct: { title, whatsapp: { label, href }, instagram: { label, href }, place },
 *                              next: { title, items }, diagnostics: null | { label, message } }
 *                            diagnostics is present only when DATA.freeDiagnostics is true
 *   enrollMessage({ name, program, format, language, contact, time }) -> string, see below
 *   enrollResult()        -> labels of the result block { title, recap: { program, format, language, time,
 *                              timeEmpty }, send, copy, note }
 *   enrollPrice(format)   -> price sentence for the chosen format index
 *   copyResult()          -> { done, instagram: { label, href }, textareaLabel } shown after "copy the text"
 *                            (textarea shown instead when the clipboard is not available)
 *
 * The WhatsApp message (enrollMessage) is lines joined with '\n':
 *   1. greeting                       always
 *   2. 'Имя: <name>'                  only when name is not empty
 *   3. 'Программа: <program>'         always (program = the chosen option label)
 *   4. 'Формат: <format>'             always (format = the chosen option label)
 *   5. 'Язык занятий: <language>'     always (language = the chosen option label)
 *   6. 'Контакт: <contact>'           only when contact is not empty
 *   7. 'Удобное время: <time>'        only when time is not empty
 * time = timeSummary(...) below. The link is https://wa.me/<DATA.phone>?text=<encodeURIComponent(message)>
 * and opens in a new tab. The message is also what 'copy the text' copies. Name and contact are trimmed.
 * The result block updates live with every choice. Nothing is sent by the site itself.
 *
 * ---- Time-slot picker -------------------------------------------------------------------------------------
 * Data source: DATA.free = { weekday(0 Sunday .. 6 Saturday): ['HH:MM', ...] } of free slots, Astana time.
 * The week is shown Monday to Sunday (order 1,2,3,4,5,6,0). A day without slots is disabled and says
 * 'нет окон'. With no day chosen the whole week's slots are listed grouped by day; choosing a day shows only
 * its slots and a 'Вся неделя' button to go back. A slot is stored as 'weekday|HH:MM'.
 * Limits: at most TWO slots (twice a week) and at most ONE slot per day. Picking a slot:
 *   - clicking a chosen slot unchooses it;
 *   - picking another slot on a day that already has one replaces it (the old one is announced as removed);
 *   - picking a third slot drops the oldest chosen slot (announced as removed).
 * The removal notice is `slotReplaced(slot)`. A free-text 'other time' field can be opened with the
 * 'Не подходит?' button (closing it clears the text). Format 'В группе' replaces the picker by one free-text
 * field and a note that the group schedule is announced before enrolment (`groupTime()`).
 *
 * Exports:
 *   weekdaysFull()        -> 7 full day names indexed by weekday (0 = Sunday)
 *   slotLabel(slot)       -> 'Вт 11:00' (short day name from DAY() in cabinet.js, then the time)
 *   freeWindows(n)        -> '<n> окно/окна/окон' (kk: '<n> бос'), see plural note in the report
 *   timePicker()          -> labels { days, none, wholeWeek, other, otherLabel, otherPlaceholder, chosen, hint }
 *   slotReplaced(slot)    -> notice string
 *   groupTime()           -> { label, note }
 *   timeSummary({ format, slots, other }) -> slot labels (skipped for group format) plus the free text, joined
 *                            with ', '; empty string when nothing was chosen
 *   slotBarLabel(slots)   -> label of the sticky 'continue' button once slots are chosen
 *                            ('<slot labels joined by ", "> · Продолжить'); v1 showed it only while at least one
 *                            slot is chosen, the format is not 'В группе' and the visitor is not already on 'contact'
 *   timeHome()            -> { title, lead, next: { to, label } } the home-page picker block; its button goes
 *                            to 'contact' without changing the programme and sets the format to individual
 */
import { t } from '../i18n.js';
import { DATA, waLink } from './site.js';
import { DAY } from './cabinet.js';

export const programOptions = (names) => [names[0], names[1], t('Помогите выбрать', 'Таңдауға көмектесіңіз')];

export const formatOptions = () => t(['Индивидуально', 'В группе', 'Пока не знаю'], ['Жеке', 'Топпен', 'Әлі білмеймін']);

export const languageOptions = () => t(['Русский', 'Казахский'], ['Орысша', 'Қазақша']);

export const enrollForm = () => ({
  questions: {
    program: t('Какая программа вам подходит?', 'Сізге қай бағдарлама сәйкес?'),
    format: t('Как хотите заниматься?', 'Қалай оқығыңыз келеді?'),
    language: t('На каком языке?', 'Қай тілде?'),
    time: t('Когда вам удобно?', 'Сізге қашан ыңғайлы?'),
  },
  contactTitle: t('Как с вами связаться', 'Сізбен қалай байланысамыз'),
  fields: {
    name: { label: t('Как к вам обращаться?', 'Есіміңіз кім?'), placeholder: '' },
    contact: {
      label: t('Телефон или Instagram, если удобнее ответить туда', 'Телефон немесе Instagram, жауапты сонда алғыңыз келсе'),
      placeholder: '',
    },
  },
  direct: {
    title: t('Написать напрямую', 'Тікелей жазу'),
    whatsapp: { label: DATA.phoneText, href: waLink() },
    instagram: { label: '@' + DATA.insta, href: 'https://www.instagram.com/' + DATA.insta },
    place: t('Астана, занятия онлайн', 'Астана, сабақтар онлайн'),
  },
  next: {
    title: t('Что будет дальше', 'Әрі қарай не болады'),
    items: t(
      ['Устаза ответит вам лично', 'Узнаем ваш уровень и цель', 'Предложим программу, формат и время', 'Вы решаете без спешки'],
      [
        'Ұстаз сізге өзі жауап береді',
        'Деңгейіңіз бен мақсатыңызды білеміз',
        'Бағдарлама, формат және уақыт ұсынамыз',
        'Асықпай шешім қабылдайсыз',
      ],
    ),
  },
  diagnostics: DATA.freeDiagnostics
    ? {
        label: t('Бесплатная диагностика чтения', 'Тегін оқу диагностикасы'),
        message: t(
          'Ассаляму алейкум! Хочу записаться на бесплатную диагностику чтения в Swadreef Academy.',
          'Ассаламу алейкум! Swadreef Academy-де тегін оқу диагностикасына жазылғым келеді.',
        ),
      }
    : null,
});

export const enrollMessage = ({ name, program, format, language, contact, time }) =>
  [
    t('Ассаляму алейкум! Хочу записаться в Swadreef Academy.', 'Ассаламу алейкум! Swadreef Academy-ге жазылғым келеді.'),
    name && t('Имя: ', 'Есімім: ') + name,
    t('Программа: ', 'Бағдарлама: ') + program,
    t('Формат: ', 'Формат: ') + format,
    t('Язык занятий: ', 'Сабақ тілі: ') + language,
    contact && t('Контакт: ', 'Байланыс: ') + contact,
    time && t('Удобное время: ', 'Ыңғайлы уақыт: ') + time,
  ]
    .filter(Boolean)
    .join('\n');

export const enrollResult = () => ({
  title: t('Ваша заявка', 'Өтініміңіз'),
  recap: {
    program: t('Программа', 'Бағдарлама'),
    format: t('Формат', 'Формат'),
    language: t('Язык', 'Тіл'),
    time: t('Время', 'Уақыт'),
    timeEmpty: t('согласуем в чате', 'чатта келісеміз'),
  },
  send: t('Отправить заявку в WhatsApp', 'WhatsApp-қа өтінім жіберу'),
  copy: t('Нет WhatsApp? Скопировать текст заявки', 'WhatsApp жоқ па? Өтінім мәтінін көшіру'),
  note: t(
    'Откроется WhatsApp с готовым текстом. Заявка уйдёт, когда вы нажмёте там «Отправить».',
    'Дайын мәтінмен WhatsApp ашылады. Сол жерде «Жіберу» батырмасын басқанда өтінім кетеді.',
  ),
});

export const enrollPrice = (format) =>
  format === 0
    ? t(`${DATA.month} за 8 уроков в месяц`, `айына 8 сабақ, ${DATA.month}`)
    : format === 1
      ? t(`${DATA.group} в месяц`, `айына ${DATA.group}`)
      : t(
          `Группа ${DATA.group} в месяц или ${DATA.lesson} за индивидуальный урок`,
          `Топ айына ${DATA.group} немесе жеке сабақ ${DATA.lesson}`,
        );

export const copyResult = () => ({
  instagram: { label: '@' + DATA.insta, href: 'https://www.instagram.com/' + DATA.insta },
});

/* ---- time-slot picker ---- */

export const weekdaysFull = () =>
  t(
    ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'],
    ['Жексенбі', 'Дүйсенбі', 'Сейсенбі', 'Сәрсенбі', 'Бейсенбі', 'Жұма', 'Сенбі'],
  );

export const slotLabel = (slot) => {
  const [d, h] = slot.split('|');
  return DAY()[d] + ' ' + h;
};

/* Russian plural: 1 окно, 2-4 окна, 5-20 окон, 21 окно, 22 окна ... with 11-14 always "окон". */
export const freeWindows = (n) => {
  const teen = n % 100 > 10 && n % 100 < 15;
  const ru = !teen && n % 10 === 1 ? 'окно' : !teen && n % 10 > 1 && n % 10 < 5 ? 'окна' : 'окон';
  return n + ' ' + t(ru, 'бос');
};

export const timePicker = () => ({
  days: t('Дни недели', 'Апта күндері'),
  none: t('нет окон', 'орын жоқ'),
  wholeWeek: t('Вся неделя', 'Бүкіл апта'),
  other: t('Не подходит? Предложить другое время', 'Сәйкес келмей ме? Басқа уақыт ұсыну'),
  otherLabel: t('Когда вам удобно?', 'Сізге қашан ыңғайлы?'),
  otherPlaceholder: t('Например, вторник после 18:00', 'Мысалы, сейсенбі 18:00-ден кейін'),
  chosen: t('Вы выбрали: ', 'Таңдағаныңыз: '),
  hint: t(
    'Можно выбрать одно или два времени в неделю. Время Астаны. Устаза подтвердит его в чате.',
    'Аптасына бір немесе екі уақыт таңдауға болады. Астана уақыты. Ұстаз оны чатта растайды.',
  ),
});

export const slotReplaced = (slot) =>
  t(`Можно выбрать два времени, поэтому ${slotLabel(slot)} убрали.`, `Екі уақыт таңдауға болады, сондықтан ${slotLabel(slot)} алынды.`);

export const groupTime = () => ({
  label: t('Удобные дни и время', 'Ыңғайлы күндер мен уақыт'),
  note: t('Расписание группы сообщим до записи.', 'Топ кестесін жазылуға дейін айтамыз.'),
});

export const timeSummary = ({ format, slots = [], other = '' }) =>
  [...(format === 1 ? [] : slots.map(slotLabel)), other].filter(Boolean).join(', ');

export const timeHome = () => ({
  title: t('Выберите <em>удобное время</em>', '<em>Ыңғайлы уақытты</em> таңдаңыз'),
  lead: t(
    'Свободные окна для индивидуальных уроков, один или два раза в неделю.',
    'Жеке сабақтарға арналған бос уақыттар, аптасына бір немесе екі рет.',
  ),
  next: { to: 'contact', label: t('Продолжить запись', 'Жазылуды жалғастыру') },
});
