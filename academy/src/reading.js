/* Reading between lessons: the diary with its streak, and the surahs a student knows by heart. The teacher sees both. */
import {
  cap,
  change,
  clock,
  dateFull,
  dateShort,
  DAY,
  dayName,
  dayOf,
  daysTo,
  duration,
  HOUR,
  html,
  Icon,
  MINUTE,
  numberOf,
  onDay,
  plural,
  recall,
  remember,
  startOf,
  t,
  toast,
  useApp,
  useLayoutEffect,
  useRef,
  useState,
  useTick,
  weekdayOf,
} from './lib.js';
import { Action, Confirm, Dialog, Empty, Field, Head, Input, Meter, Seg, Submit, useForm } from './ui.js';
import { WEEK, weekdaysShort } from './text.js';
import { findSurahs, surah, surahName } from './quran.js';

const today = () => dayOf(clock());
const minutesOn = (reading, day) => reading.days.find((x) => x.day === day)?.minutes ?? 0;
export const minutesText = (n) => `${n} ${plural(n, 'минута', 'минуты', 'минут', 'минут')}`;
const inARow = (n) => t(`${n} ${plural(n, 'день', 'дня', 'дней')} подряд`, `қатарынан ${n} күн`);
/** Minutes of the last seven days. */
export const weekOf = (reading) => reading.days.filter((x) => daysTo(startOf(x.day)) > -7).reduce((n, x) => n + x.minutes, 0);

/* ───── the stopwatch: it goes on while she is on another screen or has closed the page ───── */
/* { at: when it was started, until: when she stopped it, if that could not be sent yet }. Looked up every time,
   because another tab may have stopped it */
const running = (who) => recall('sw-reading-' + who);
const FORGOTTEN = 4 * HOUR;

/** Adds minutes to a day. */
const add = async (reading, day, minutes) => {
  const out = await change('POST', '/reading/' + day, { minutes });
  if (out)
    toast(
      out.minutes >= reading.goal && out.minutes - minutes < reading.goal
        ? t('Цель на день выполнена. МашаАллах!', 'Күндік мақсат орындалды. МашаАллаһ!')
        : t(`Записано. Всего за день: ${minutesText(out.minutes)}.`, `Жазылды. Бір күнде барлығы: ${minutesText(out.minutes)}.`),
    );
  return out;
};

const Stopwatch = ({ s, onForgotten }) => {
  const who = s.me.id;
  const [, look] = useState(0);
  const set = (next) => {
    remember('sw-reading-' + who, next);
    if (!next) begin(false);
    look((n) => n + 1);
  };
  useTick(1000);
  const box = useRef();
  const [begun, begin] = useState(false); // here and now, not on a page opened later
  const [sure, ask] = useState(false);
  const on = running(who);
  /* the next press of a keyboard stops it, and does not throw it away */
  useLayoutEffect(() => {
    if (begun) box.current?.nextElementSibling.focus();
  }, [begun]);
  if (!on)
    return html`<button
      type="button"
      class="btn"
      onClick=${() => {
        set({ at: clock() });
        begin(true);
      }}
    >
      <${Icon} name="play" /><span>${t('Начать чтение', 'Оқуды бастау')}</span>
    </button>`;
  const passed = Math.max(0, (on.until ?? clock()) - on.at);
  const day = dayOf(on.at);
  const stop = async () => {
    if (!running(who)) return look((n) => n + 1); // stopped in another tab a moment ago
    if (daysTo(startOf(day)) <= -7) {
      set(null);
      return toast(
        t(
          'Секундомер шёл больше недели, поэтому мы его сбросили. Запишите сегодняшнее чтение заново.',
          'Секундомер бір аптадан көп жүрді, сондықтан ол тоқтатылды. Бүгінгі оқуды қайта жазыңыз.',
        ),
      );
    }
    if (passed > FORGOTTEN) {
      set(null);
      return onForgotten(day);
    }
    /* the time ends here, even if there is no network to send it */
    set({ at: on.at, until: on.at + passed });
    if (await add(s.reading, day, Math.max(1, Math.round(passed / MINUTE)))) set(null);
  };
  return html`
    <div class="watch" role="timer" ref=${box} aria-label=${t('Идёт чтение', 'Оқу жүріп жатыр')}><span class="rec-dot"></span><b>${passed > FORGOTTEN ? t('больше 4 часов', '4 сағаттан көп') : duration(passed / 1000)}</b></div>
    <${Action} icon=${on.until ? 'check' : 'stop'} run=${stop}>${on.until ? t('Записать', 'Жазу') : t('Закончить', 'Аяқтау')}<//>
    <button type="button" class="link" onClick=${() => (passed < MINUTE ? set(null) : ask(true))}>${t('Не записывать', 'Жазбау')}</button>
    ${
      sure &&
      html`<${Confirm}
      title=${t('Не записывать это чтение?', 'Бұл оқуды жазбау керек пе?')}
      text=${t('Время, которое прошло на секундомере, пропадёт.', 'Секундомердегі уақыт жойылады.')}
      yes=${t('Не записывать', 'Жазбау')}
      run=${() => (set(null), true)}
      onClose=${() => ask(false)}
    />`
    }
  `;
};

/* ───── one day ───── */
const EditDay = ({ reading, day, hint, onClose }) => {
  const was = reading.days.find((x) => x.day === day);
  const form = useForm({ minutes: was?.minutes ? String(was.minutes) : '', note: was?.note ?? '' }, async (v, fail) => {
    const ok = await change(
      'PUT',
      '/reading/' + day,
      { minutes: v.minutes.trim() ? numberOf(v.minutes) : 0, note: v.note }, // an empty field takes the minutes away
      { onError: fail, done: t('Записано в дневник.', 'Күнделікке жазылды.') },
    );
    if (ok) onClose();
  });
  return html`
    <${Dialog} title=${cap(dayName(startOf(day)))} onClose=${onClose}>
      <form class="form" onSubmit=${form.submit} novalidate>
        ${hint && html`<p class="note">${hint}</p>`}
        <${Input} form=${form} name="minutes" label=${t('Сколько минут читали', 'Қанша минут оқыдыңыз')} type="text" inputmode="numeric" maxlength="6" />
        <${Input} form=${form} name="note" label=${t('Что читали', 'Не оқыдыңыз')} optional=${true} type="text" maxlength="200" placeholder=${t('Например: Аль-Мульк, аяты 1-10', 'Мысалы: Мүлік, 1-10 аяттар')} />
        <div class="actions end"><${Submit} form=${form}>${t('Сохранить', 'Сақтау')}<//></div>
      </form>
    <//>
  `;
};

/** Five weeks, a row for each weekday. onPick: she can write down the last days later. */
export const ReadingCalendar = ({ reading, onPick }) => {
  const start = startOf(today()) - (((weekdayOf(clock()) + 6) % 7) + 28) * DAY;
  const days = Array.from({ length: 35 }, (_, i) => dayOf(start + i * DAY));
  const levelOf = (x) => (!x || (!x.minutes && !x.active) ? 0 : x.minutes >= reading.goal ? 3 : x.minutes >= reading.goal / 2 ? 2 : 1);
  return html`
    <div class="month">
      ${WEEK.map((d) => html`<span key=${d} class="month-day" aria-hidden="true">${weekdaysShort()[d]}</span>`)}
      ${days.map((day) => {
        const x = reading.days.find((y) => y.day === day);
        const away = daysTo(startOf(day));
        const what =
          away > 0
            ? ''
            : x?.minutes
              ? minutesText(x.minutes)
              : x?.active
                ? t('чтение отправлено или повторено', 'оқу жіберілді немесе қайталанды')
                : t('не читала', 'оқымаған');
        const cls = `cell l${levelOf(x)}${away === 0 ? ' now' : ''}${away > 0 ? ' ahead' : ''}`;
        const label = `${dateFull(startOf(day))}: ${what}`;
        const inside = html`<span>${Number(day.slice(8))}</span>`;
        return onPick && away <= 0 && away > -7
          ? html`<button type="button" key=${day} class=${cls} title=${label} aria-label=${label} onClick=${() => onPick(day)}>${inside}</button>`
          : html`<span key=${day} class=${cls} title=${what && label} role=${what ? 'img' : undefined} aria-label=${what ? label : undefined} aria-hidden=${what ? undefined : 'true'}>${inside}</span>`;
      })}
    </div>
    <p class="scale" aria-hidden="true">${t('меньше', 'аз')}<i class="cell l0"></i><i class="cell l1"></i><i class="cell l2"></i><i class="cell l3"></i>${t('вся цель', 'мақсат толық')}</p>
  `;
};

const Diary = ({ s }) => {
  const { reading } = s;
  const [edit, show] = useState(null); // { day, hint }
  const read = minutesOn(reading, today());
  const notes = reading.days.filter((x) => x.note).reverse().slice(0, 8); // prettier-ignore
  const hours = Math.floor(reading.total / 60);
  return html`
    <div class="cols">
      <div class="stack">
        <section class="card glass" aria-labelledby="day-h">
          <div class="row"><h2 class="h3" id="day-h">${t('Сегодня', 'Бүгін')}</h2><b class="big">${read}<small> / ${reading.goal} ${t('мин', 'мин')}</small></b></div>
          <${Meter} value=${(read / reading.goal) * 100} label=${t(`Прочитано ${read} из ${reading.goal} минут`, `${reading.goal} минуттың ${read} минуты оқылды`)} />
          <div class="actions">
            <${Stopwatch} s=${s} onForgotten=${(day) => show({ day, hint: t('Секундомер шёл больше 4 часов: похоже, его забыли остановить. Запишите минуты сами.', 'Секундомер 4 сағаттан көп жүрді: тоқтату ұмытылған сияқты. Минуттарды өзіңіз жазыңыз.') })} />
          </div>
          <div class="pills">
            ${[5, 10, 20].map((n) => html`<${Action} key=${n} class="pill-btn" run=${() => add(reading, today(), n)}>+${n} ${t('мин', 'мин')}<//>`)}
            <button type="button" class="pill-btn" onClick=${() => show({ day: today() })}><${Icon} name="edit" /><span>${t('Записать подробно', 'Толығырақ жазу')}</span></button>
          </div>
        </section>
        <section class="card glass" aria-labelledby="month-h">
          <div class="row"><h2 class="h3" id="month-h">${t('Пять недель', 'Бес апта')}</h2></div>
          <${ReadingCalendar} reading=${reading} onPick=${(day) => show({ day })} />
          <p class="hint">${t('Нажмите на день, чтобы дописать: последнюю неделю можно исправить.', 'Толықтыру үшін күнді басыңыз: соңғы аптаны түзетуге болады.')}</p>
        </section>
      </div>
      <div class="stack">
        <section class="card glass" aria-labelledby="streak-h">
          <h2 class="h3" id="streak-h">${t('Без пропусков', 'Үзіліссіз')}</h2>
          <p class="streak"><${Icon} name="flame" />${t('', html`<span>Қатарынан</span>`)}<b class="big">${reading.streak}</b><span>${plural(reading.streak, 'день подряд', 'дня подряд', 'дней подряд', 'күн')}</span></p>
          <dl class="facts">
            <div><dt>${t('Лучший результат', 'Ең жақсы нәтиже')}</dt><dd>${reading.best} ${plural(reading.best, 'день', 'дня', 'дней', 'күн')}</dd></div>
            <div><dt>${t('За неделю', 'Бір аптада')}</dt><dd>${minutesText(weekOf(reading))}</dd></div>
            <div><dt>${t('За всё время', 'Барлық уақытта')}</dt><dd>${hours ? t(`${hours} ч ${reading.total % 60} мин`, `${hours} сағ ${reading.total % 60} мин`) : minutesText(reading.total)}</dd></div>
          </dl>
          <p class="hint">${t('Засчитываются минуты, отправленная запись и повторение наизусть.', 'Минуттар, жіберілген жазба және жатқа қайталау есептеледі.')}</p>
        </section>
        <section class="card glass" aria-labelledby="goal-h">
          <h2 class="h3" id="goal-h">${t('Цель на день', 'Күндік мақсат')}</h2>
          <div class="pills" role="group" aria-labelledby="goal-h">
            ${[...new Set([10, 15, 20, 30, 45, 60, reading.goal])]
              .sort((a, b) => a - b)
              .map(
                (n) =>
                  html`<button key=${n} type="button" class=${'pill-btn' + (n === reading.goal ? ' strong' : '')} aria-pressed=${String(n === reading.goal)} onClick=${() => n !== reading.goal && change('PUT', '/goal', { minutes: n }, { done: t(`Новая цель: ${n} минут в день.`, `Жаңа мақсат: күніне ${n} минут.`) })}>${n} ${t('мин', 'мин')}</button>`,
              )}
          </div>
        </section>
        ${
          notes.length > 0 &&
          html`<section class="card glass" aria-labelledby="notes-h">
          <h2 class="h3" id="notes-h">${t('Записи дневника', 'Күнделік жазбалары')}</h2>
          <ul class="history">
            ${notes.map((x) => html`<li key=${x.day}><span class="history-date">${dateShort(startOf(x.day))}</span><span class="history-text">${x.note}</span></li>`)}
          </ul>
        </section>`
        }
      </div>
    </div>
    ${edit && html`<${EditDay} key=${edit.day} reading=${reading} day=${edit.day} hint=${edit.hint} onClose=${() => show(null)} />`}
  `;
};

/* ───── by heart ───── */
export const dueSurahs = (s) => s.surahs.filter((x) => x.next_on <= today());
export const ayahsText = (n) => `${n} ${plural(n, 'аят', 'аята', 'аятов', 'аят')}`;
/** "12 surahs, 96 ayahs": whole ones, and all the ayahs. */
export const knownText = (surahs) => {
  const whole = surahs.filter((x) => x.ayahs === surah(x.surah).ayahs).length;
  const all = surahs.reduce((n, x) => n + x.ayahs, 0);
  return `${t(`${whole} ${plural(whole, 'сура целиком', 'суры целиком', 'сур целиком')}`, `толық ${whole} сүре`)}, ${t('всего', 'барлығы')} ${ayahsText(all)}`;
};

/** Asks for a number of ayahs. known: null for a new one. send(ayahs) saves, resolves to null when it could not. */
export const AyahsForm = ({
  n,
  known,
  send,
  label,
  ask = t('Сколько аятов знаете с начала суры', 'Сүренің басынан неше аят білесіз'),
  children,
}) => {
  const { ayahs } = surah(n);
  const form = useForm({ ayahs: String(known ?? (ayahs <= 11 ? ayahs : '')) }, (v, fail) => {
    const count = Number(v.ayahs);
    if (!Number.isInteger(count) || count < 1 || count > ayahs)
      return form.setError({ field: 'ayahs', text: t(`От 1 до ${ayahs}.`, `1 мен ${ayahs} аралығында.`) });
    return send(count, fail);
  });
  return html`
    <form class="form" onSubmit=${form.submit} novalidate>
      <${Field} form=${form} name="ayahs" label=${ask}>
        <div class="with-all">
          <input class="input" id=${form.id + 'ayahs'} name="ayahs" type="number" inputmode="numeric" min="1" max=${ayahs} value=${form.v.ayahs} aria-describedby=${form.error ? form.id + 'ayahs-help' : undefined} onInput=${(e) => form.set('ayahs', e.target.value)} />
          <span class="hint">${t(`из ${ayahs}`, `/ ${ayahs}`)}</span>
          <button type="button" class="pill-btn" disabled=${form.v.ayahs === String(ayahs)} onClick=${() => form.set('ayahs', String(ayahs))}>${t('Вся сура', 'Толық сүре')}</button>
        </div>
      <//>
      <div class="actions end">${children}<${Submit} form=${form}>${label}<//></div>
    </form>
  `;
};

/** Chooses a surah that is not on the list yet, then asks how much of it she knows. send(n, ayahs, fail) */
export const AddSurah = ({ taken, send, ask, onClose }) => {
  const [words, find] = useState('');
  const [n, pick] = useState(null);
  const list = findSurahs(words);
  if (n)
    return html`<${Dialog} key="count" title=${surahName(n)} onClose=${onClose}>
      <p class="arabic" lang="ar" dir="rtl">${surah(n).ar}</p>
      <${AyahsForm} n=${n} known=${null} ask=${ask} label=${t('Добавить', 'Қосу')} send=${async (count, fail) => (await send(n, count, fail)) && onClose()}>
        <button type="button" class="btn glassy" onClick=${() => pick(null)}>${t('Назад', 'Артқа')}</button>
      <//>
    <//>`;
  return html`
    <${Dialog} key="list" title=${t('Какая сура?', 'Қай сүре?')} onClose=${onClose}>
      <div class="find">
        <${Icon} name="search" />
        <input class="input" type="search" value=${words} aria-label=${t('Найти суру', 'Сүрені табу')} placeholder=${t('Название или номер', 'Атауы немесе нөмірі')} onInput=${(e) => find(e.target.value)} />
      </div>
      <p class="hint status" role="status">${list.length ? '' : t('Такой суры нет. Попробуйте номер.', 'Мұндай сүре жоқ. Нөмірін жазып көріңіз.')}</p>
      <ul class="surah-pick">
        ${list.map(
          (x) => html`
            <li key=${x.n}>
              <button type="button" disabled=${taken.includes(x.n)} onClick=${() => pick(x.n)}>
                <span class="num">${x.n}</span><span class="task-text"><b>${surahName(x.n)}</b><small>${taken.includes(x.n) ? t('уже в списке', 'тізімде бар') : ayahsText(x.ayahs)}</small></span
                ><span class="arabic" lang="ar" dir="rtl">${x.ar}</span>
              </button>
            </li>
          `,
        )}
      </ul>
    <//>
  `;
};

/** The text of a surah, to check herself by. */
const Text = ({ n, children = t('Открыть текст суры', 'Сүренің мәтінін ашу') }) =>
  html`<a class="link" href=${'https://quran.com/' + n} target="_blank" rel="noopener"><${Icon} name="book" /><span>${children}</span></a>`;

/** The teacher has accepted all she knows of it; a part is told in words, see below. */
export const Heard = ({ x }) =>
  x.heard >= x.ayahs && html`<span class="tag here"><${Icon} name="check" />${t('принято', 'қабылданды')}</span>`;

const repeatText = (x) => {
  const at = startOf(x.next_on);
  return daysTo(at) <= 0 ? t('повторить сегодня', 'бүгін қайталау керек') : t(`повторить ${onDay(at)}`, `${onDay(at)} қайталау керек`);
};

export const SurahRow = ({ x, onOpen, children }) => {
  const { ayahs, ar } = surah(x.surah);
  const part = x.heard > 0 && x.heard < x.ayahs ? t(`, принято ${x.heard}`, `, ${x.heard} қабылданды`) : '';
  const inside = html`
    <span class="num">${x.surah}</span>
    <span class="task-text">
      <b>${surahName(x.surah)}</b>
      <small>${x.ayahs === ayahs ? ayahsText(ayahs) : t(`${x.ayahs} из ${ayahs} аятов`, `${x.ayahs} / ${ayahs} аят`)}${part} · ${repeatText(x)}</small>
    </span>
    <span class="arabic" lang="ar" dir="rtl">${ar}</span>
  `;
  return html`<li class="surah" data-surah=${x.surah}>
    ${onOpen ? html`<button type="button" class="surah-main" onClick=${onOpen}>${inside}</button>` : html`<span class="surah-main">${inside}</span>`}
    ${children}
  </li>`;
};

const Surah = ({ x, onClose }) => {
  const put = (ayahs, done, fail) => change('PUT', '/surahs/' + x.surah, { ayahs }, { onError: fail, done });
  const [leaving, leave] = useState(false);
  const remove = async () => (await put(0, t('Сура убрана из списка.', 'Сүре тізімнен алынды.'))) && onClose();
  /* the teacher's mark goes with it, so she is asked */
  if (leaving)
    return html`<${Confirm}
      key="leave"
      title=${t('Убрать суру из списка?', 'Сүрені тізімнен алу керек пе?')}
      text=${t('Отметка устазы тоже пропадёт. Если добавите суру снова, устазе придётся принять её ещё раз.', 'Ұстаздың белгісі де жойылады. Сүрені қайта қоссаңыз, ұстаз оны тағы бір рет қабылдауы керек болады.')}
      yes=${t('Убрать', 'Алу')}
      run=${remove}
      onClose=${() => leave(false)}
    />`;
  return html`
    <${Dialog} title=${surahName(x.surah)} onClose=${onClose}>
      <p class="arabic" lang="ar" dir="rtl">${surah(x.surah).ar}</p>
      <p class="hint">
        ${cap(repeatText(x))}.
        ${' '}${x.heard ? t(`Устаза приняла: ${ayahsText(x.heard)}.`, `Ұстаз қабылдағаны: ${ayahsText(x.heard)}.`) : t('Устаза ещё не слушала.', 'Ұстаз әлі тыңдаған жоқ.')}
      </p>
      <${Text} n=${x.surah} />
      <${AyahsForm} n=${x.surah} known=${x.ayahs} label=${t('Сохранить', 'Сақтау')} send=${async (count, fail) => (count === x.ayahs || (await put(count, t('Сохранено.', 'Сақталды.'), fail))) && onClose()}>
        <${Action} class="link" icon="trash" run=${async () => (x.heard ? leave(true) : remove())}>${t('Убрать из списка', 'Тізімнен алу')}<//>
      <//>
    <//>
  `;
};

const ByHeart = ({ s }) => {
  const [dialog, show] = useState(null); // 'add' or a surah's number
  const due = dueSurahs(s);
  const one = s.surahs.find((x) => x.surah === dialog);
  const repeat = (x, well) =>
    change(
      'POST',
      `/surahs/${x.surah}/repeat`,
      { well },
      {
        done: well
          ? t('МашаАллах! Теперь повторите позже.', 'МашаАллаһ! Енді кейінірек қайталаңыз.')
          : t('Ничего страшного, повторите завтра.', 'Оқасы жоқ, ертең қайталаңыз.'),
      },
    );
  return html`
    ${
      due.length > 0 &&
      html`<section aria-labelledby="due-h">
      <h2 class="h3 sub" id="due-h">${t('Повторить сегодня', 'Бүгін қайталау')}</h2>
      <ul class="list">
        ${due.map(
          (x) => html`
            <li key=${x.surah} class="card glass repeat" data-due=${x.surah}>
              <div class="row"><b>${surahName(x.surah)}</b><span class="arabic" lang="ar" dir="rtl">${surah(x.surah).ar}</span></div>
              <p class="hint">${t('Прочитайте наизусть вслух, потом проверьте по мусхафу.', 'Жатқа дауыстап оқып, сосын мұсхафтан тексеріңіз.')}</p>
              <div class="actions">
                <${Action} class="btn sm" icon="check" run=${() => repeat(x, true)}>${t('Без ошибок', 'Қатесіз')}<//>
                <${Action} class="btn sm glassy" icon="repeat" run=${() => repeat(x, false)}>${t('Были ошибки', 'Қате болды')}<//>
                <${Text} n=${x.surah}>${t('Проверить по тексту', 'Мәтіннен тексеру')}<//>
              </div>
            </li>
          `,
        )}
      </ul>
    </section>`
    }
    <section aria-labelledby="known-h">
      <div class="row head-row">
        <h2 class="h3 sub" id="known-h">${t('Мои суры', 'Менің сүрелерім')}</h2>
        <button type="button" class="btn sm" data-add onClick=${() => show('add')}><${Icon} name="plus" /><span>${t('Добавить', 'Қосу')}</span></button>
      </div>
      ${
        s.surahs.length
          ? html`<p class="hint">${cap(knownText(s.surahs))}. ${t('Чем лучше помните суру, тем реже она просит повторения.', 'Сүрені жақсы білген сайын, ол сирек қайталанады.')}</p>
            <ul class="card glass surahs">
              ${s.surahs.map((x) => html`<${SurahRow} key=${x.surah} x=${x} onOpen=${() => show(x.surah)}><${Heard} x=${x} /><//>`)}
            </ul>`
          : html`<${Empty} icon="book">${t('Добавьте суры, которые знаете наизусть. Кабинет напомнит, когда повторить каждую.', 'Жатқа білетін сүрелеріңізді қосыңыз. Кабинет әрқайсысын қашан қайталау керегін еске салады.')}<//>`
      }
    </section>
    ${dialog === 'add' && html`<${AddSurah} taken=${s.surahs.map((x) => x.surah)} send=${(n, ayahs, fail) => change('PUT', '/surahs/' + n, { ayahs }, { onError: fail, done: t('Сура добавлена. Завтра повторим.', 'Сүре қосылды. Ертең қайталаймыз.') })} onClose=${() => show(null)} />`}
    ${one && html`<${Surah} key=${one.surah} x=${one} onClose=${() => show(null)} />`}
  `;
};

export const Reading = ({ id }) => {
  const s = useApp();
  const tab = id === 'surahs' ? 'surahs' : 'diary';
  return html`
    <${Head}
      title=${t('Чтение дома', 'Үйдегі оқу')}
      lead=${tab === 'diary' ? t('Каждый день понемногу лучше, чем много один раз.', 'Күн сайын аздап оқу бір рет көп оқығаннан жақсы.') : t('Что знаете наизусть и что пора повторить.', 'Жатқа білетініңіз және қайталау керегі.')}
    />
    <${Seg}
      label=${t('Что показать', 'Нені көрсету')}
      value=${tab}
      onChange=${(v) => (location.hash = v === 'diary' ? '#/reading' : '#/reading/surahs')}
      options=${[
        ['diary', t('Дневник', 'Күнделік')],
        ['surahs', t('Наизусть', 'Жатқа'), dueSurahs(s).length],
      ]}
    />
    ${tab === 'diary' ? html`<${Diary} s=${s} />` : html`<${ByHeart} s=${s} />`}
  `;
};

/** On the first screen: today's minutes, one press to add some, and what to repeat. */
export const ReadingToday = ({ s }) => {
  const { reading } = s;
  const read = minutesOn(reading, today());
  const due = dueSurahs(s);
  const timing = running(s.me.id);
  return html`
    <section class="card glass" aria-labelledby="read-h">
      <div class="row"><h2 class="h3" id="read-h">${t('Чтение сегодня', 'Бүгінгі оқу')}</h2><b class="big">${read}<small> / ${reading.goal} ${t('мин', 'мин')}</small></b></div>
      <${Meter} value=${(read / reading.goal) * 100} label=${t(`Прочитано ${read} из ${reading.goal} минут`, `${reading.goal} минуттың ${read} минуты оқылды`)} />
      ${reading.streak > 0 && html`<p class="streak small"><${Icon} name="flame" /><span>${cap(inARow(reading.streak))}</span></p>`}
      <div class="actions">
        <${Action} class="btn sm glassy" icon="plus" run=${() => add(reading, today(), 10)}>${t('10 минут', '10 минут')}<//>
        <a class="link" href="#/reading">${timing ? t('Секундомер идёт', 'Секундомер жүріп тұр') : t('Дневник', 'Күнделік')}<${Icon} name="arrow" /></a>
      </div>
      ${
        due.length > 0 &&
        html`<a class="due" href="#/reading/surahs"><${Icon} name="book" /><span><b>${t('Повторить наизусть', 'Жатқа қайталау')}</b><small>${due.map((x) => surahName(x.surah)).join(', ')}</small></span><${Icon} name="right" /></a>`
      }
    </section>
  `;
};
