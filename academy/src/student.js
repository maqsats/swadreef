/* The student's screens: today, homework with the recorder, practice, progress and materials. */
import {
  atTime,
  cap,
  change,
  clock,
  dateFull,
  dateShort,
  dayName,
  dayOf,
  daysText,
  DAY,
  dueText,
  duration,
  getLang,
  HOUR,
  html,
  Icon,
  localTime,
  MINUTE,
  plural,
  t,
  throughDay,
  time,
  toast,
  useApp,
  useBusy,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useTick,
  whatsapp,
} from './lib.js';
import { upload } from './api.js';
import { FreshNews, ReadNews } from './news.js';
import { letter } from './quran.js';
import { ReadingToday } from './reading.js';
import { Trainer } from './trainer.js';
import { Certificates } from './papers.js';
import { Moments, Player, RecordingNow, takes, useRecorder } from './audio.js';
import { MaterialList } from './materials.js';
import { Action, Area, Check, Confirm, Dialog, Empty, Head, Meter, Out, Seg, Submit, useForm } from './ui.js';
import { attendance, errorText, levels, marks, passportPercent, rules, slotsText, taskStatus } from './text.js';

const LESSON = 50 * MINUTE;
const unseen = (a) => a.recordings.find((r) => r.review && !r.seen);
const toBeDone = (a) => a.status === 'new' || a.status === 'redo';
const toDo = (s) => s.assignments.filter(toBeDone);
export const studentBadges = (s) => ({
  today: s.news.filter((n) => !n.seen).length,
  homework: toDo(s).length + s.assignments.filter((a) => a.status === 'done' && unseen(a)).length,
});

/* ───── lesson ───── */
/* a lesson for her alone can be moved, that of a group only missed */
const cannot = (solo) => (solo ? t('Перенести или пропустить', 'Ауыстыру немесе келмеу') : t('Не смогу прийти', 'Келе алмаймын'));
/** Up to three other times. value: [[day, time], ...] */
const Wishes = ({ form, first }) => {
  const value = form.v.wishes;
  const put = (i, part, x) => form.set('wishes', value.map((w, n) => (n === i ? (part ? [w[0], x] : [x, w[1]]) : w))); // prettier-ignore
  const error = form.error?.field === 'wishes' ? form.error.text : '';
  return html`
    <fieldset class="field" data-field="wishes">
      <legend>${t('Когда вам удобно, время Астаны', 'Қай уақыт ыңғайлы, Астана уақыты')}</legend>
      ${value.map(
        ([day, at], i) => html`
          <div class="slot-row" key=${i}>
            <input class="input" type="date" aria-label=${t('День', 'Күні')} min=${dayOf(clock())} max=${dayOf(clock() + 34 * DAY)} value=${day} onInput=${(e) => put(i, 0, e.target.value)} />
            <input class="input" type="time" aria-label=${t('Время', 'Уақыты')} value=${at} onInput=${(e) => put(i, 1, e.target.value)} />
            <button type="button" class="round" aria-label=${t('Убрать это время', 'Бұл уақытты алып тастау')} onClick=${() =>
              form.set(
                'wishes',
                value.filter((_, n) => n !== i),
              )}><${Icon} name="close" /></button>
          </div>
        `,
      )}
      ${
        value.length < 3 &&
        html`<button type="button" class="link" onClick=${() => form.set('wishes', [...value, value.length ? [dayOf(atTime(value.at(-1)[0] || first[0], '12:00') + DAY), value.at(-1)[1]] : first])}>
        <${Icon} name="plus" /><span>${value.length ? t('Ещё вариант', 'Тағы бір нұсқа') : t('Предложить другое время', 'Басқа уақыт ұсыну')}</span>
      </button>`
      }
      ${error ? html`<p class="error" role="alert">${error}</p>` : html`<p class="hint">${t('Необязательно. До трёх вариантов, и устаза выберет удобный.', 'Міндетті емес. Үш нұсқаға дейін, ұстаз ыңғайлысын таңдайды.')}</p>`}
    </fieldset>
  `;
};

const Away = ({ lesson, solo, onClose }) => {
  const late = lesson.starts_at - (lesson.away_at ?? clock()) < DAY;
  const first = [dayOf(Math.max(lesson.starts_at, clock()) + DAY), time(lesson.starts_at)];
  const form = useForm({ note: lesson.away_note ?? '', wishes: lesson.wishes.map((at) => [dayOf(at), time(at)]) }, async (v, fail) => {
    if (v.wishes.some(([day, at]) => !day || !at))
      return form.setError({ field: 'wishes', text: t('Выберите день и время.', 'Күн мен уақытты таңдаңыз.') });
    const ok = await change(
      'PUT',
      `/lessons/${lesson.id}/away`,
      { note: v.note, wishes: v.wishes.map(([day, at]) => atTime(day, at)) },
      {
        onError: fail,
        done: v.wishes.length
          ? t('Устаза увидит вашу просьбу.', 'Ұстаз өтінішіңізді көреді.')
          : t('Устаза увидит, что вы не сможете прийти.', 'Ұстаз келе алмайтыныңызды көреді.'),
      },
    );
    if (ok) onClose();
  });
  return html`
    <${Dialog} title=${cannot(solo)} onClose=${onClose}>
      <form class="form" onSubmit=${form.submit} novalidate>
        <p>${cap(dateFull(lesson.starts_at))}, ${time(lesson.starts_at)}</p>
        ${
          solo &&
          html`<p class=${'note' + (late ? ' warn' : '')}>
          ${
            late
              ? t(
                  'До урока меньше 24 часов. По правилам академии такой урок считается проведённым.',
                  'Сабаққа 24 сағаттан аз қалды. Академия ережесі бойынша мұндай сабақ өткізілген болып саналады.',
                )
              : t(
                  'До урока больше 24 часов, его можно перенести. Предложите время, которое вам подходит.',
                  'Сабаққа 24 сағаттан көп уақыт бар, оны ауыстыруға болады. Өзіңізге ыңғайлы уақытты ұсыныңыз.',
                )
          }
        </p>`
        }
        ${solo && html`<${Wishes} form=${form} first=${first} />`}
        <${Area}
          form=${form}
          name="note"
          rows=${2}
          label=${t('Что случилось', 'Не болды')}
          optional=${true}
          max=${300}
        />
        <div class="actions end">
          ${lesson.away && html`<${Coming} l=${lesson} class="btn glassy" onDone=${onClose} />`}
          <${Submit} form=${form}>${lesson.away ? t('Сохранить', 'Сақтау') : form.v.wishes.length ? t('Попросить перенести', 'Ауыстыруды сұрау') : t('Предупредить устазу', 'Ұстазға ескерту')}<//>
        </div>
      </form>
    <//>
  `;
};

/** She has found the time after all. */
const Coming = ({ l, onDone = () => {}, ...rest }) => html`<${Action}
  ...${rest}
  run=${async () => (await change('PUT', `/lessons/${l.id}/away`, { away: false }, { done: t('Устаза ждёт вас на уроке.', 'Ұстаз сізді сабақта күтеді.') })) && onDone()}
  >${t('Всё-таки приду', 'Бәрібір келемін')}<//
>`;

/** What became of her request for another time. */
const wishText = (l) =>
  l.wishes.length
    ? `${t('Вы предложили: ', 'Сіз ұсындыңыз: ')}${l.wishes.map((at) => `${dayName(at)}, ${time(at)}`).join('; ')}. ${t('Ждём ответа устазы.', 'Ұстаздың жауабын күтіңіз.')}`
    : l.refused
      ? t('Устаза не сможет в предложенное время.', 'Ұстаз ұсынылған уақытта бос емес.')
      : '';

/** The lessons after the next one: what has been moved, and where she can say in good time that she cannot come. */
const Later = ({ s, after, ask }) => {
  const planned = s.lessons.filter((l) => l.status === 'planned' && l.starts_at > after).slice(0, 3);
  if (!planned.length) return null;
  const off = (l) => l.status === 'cancelled' && !l.holiday && l.starts_at > after && l.starts_at < planned.at(-1).starts_at;
  return html`
    <section aria-labelledby="later-h">
      <h2 class="h3 sub" id="later-h">${t('Следующие уроки', 'Келесі сабақтар')}</h2>
      <ul class="card glass plain-list">
        ${s.lessons
          .filter((l) => planned.includes(l) || off(l))
          .map((l) => {
            const at = `${dateFull(l.starts_at)}, ${time(l.starts_at)}`;
            const note =
              l.status === 'cancelled'
                ? t('Урока не будет', 'Сабақ болмайды')
                : l.away
                  ? wishText(l) || t('Вы предупредили, что не придёте', 'Келмейтініңізді ескерттіңіз')
                  : l.moved && t('Перенесён на это время', 'Осы уақытқа ауыстырылды');
            return html`<li key=${l.id} class="later">
              <span class="task-text"><b class=${l.status}>${cap(at)}</b>${note && html`<small>${note}</small>`}</span>
              ${
                l.status === 'planned' &&
                html`<button type="button" class="link" onClick=${() => ask(l)}>${l.away ? t('Изменить', 'Өзгерту') : cannot(s.class.kind === 'solo')}<span class="sr">: ${at}</span></button>`
              }
            </li>`;
          })}
      </ul>
    </section>
  `;
};

const Lessons = ({ s }) => {
  useTick();
  const [asking, setAsking] = useState(null); // { id, at }: the lesson she cannot come to
  const ask = (l) => setAsking({ id: l.id, at: l.starts_at });
  const lesson = asking && s.lessons.find((l) => l.id === asking.id && l.starts_at === asking.at && l.status === 'planned');
  const lost = Boolean(asking && !lesson);
  useEffect(() => {
    if (!lost) return;
    setAsking(null);
    toast(
      t(
        'Устаза только что изменила этот урок. Посмотрите, как теперь.',
        'Ұстаз бұл сабақты жаңа ғана өзгертті. Енді қалай екенін қараңыз.',
      ),
    );
  }, [lost]);
  const now = clock();
  const next = s.lessons.find((x) => x.status === 'planned' && x.starts_at > now - LESSON);
  return html`
    <${NextLesson} s=${s} l=${next} now=${now} ask=${ask} />
    ${next && html`<${Later} s=${s} after=${next.starts_at} ask=${ask} />`}
    ${lesson && html`<${Away} key=${lesson.id} lesson=${lesson} solo=${s.class.kind === 'solo'} onClose=${() => setAsking(null)} />`}
  `;
};

const NextLesson = ({ s, l, now, ask }) => {
  /* one she may still be counting on */
  const off = s.lessons.find((x) => x.status === 'cancelled' && x.starts_at > now && x.starts_at < (l?.starts_at ?? now + 14 * DAY));
  const day = dayOf(off?.holiday ? off.starts_at : now);
  const rest = (off?.holiday || !l) && s.breaks.find((b) => b.first <= day && day <= b.last);
  if (rest && !l)
    return html`
      <article class="card glass dark lesson">
        <p class="eyebrow">${t('Следующий урок', 'Келесі сабақ')}</p>
        <h2>${t('Каникулы', 'Демалыс')}</h2>
        <p class="lesson-meta"><${Icon} name="sun" />${cap(daysText(rest.first, rest.last))}</p>
        <p>${t('Потом уроки продолжатся по вашему расписанию.', 'Кейін сабақ кестеңіз бойынша жалғасады.')}</p>
      </article>
    `;
  const cancelled =
    off &&
    html`<p class="lesson-meta off">
      ${off.holiday ? html`<${Icon} name="sun" />${t('Каникулы', 'Демалыс')}${rest ? ' ' + throughDay(rest.last) : ''}` : html`<${Icon} name="close" />${t(`Урока не будет: ${dateFull(off.starts_at)}, ${time(off.starts_at)}`, `Сабақ болмайды: ${dateFull(off.starts_at)}, ${time(off.starts_at)}`)}`}
    </p>`;
  if (!l)
    return html`
      <article class="card glass dark lesson">
        <p class="eyebrow">${t('Следующий урок', 'Келесі сабақ')}</p>
        ${cancelled}
        <h2>${t('Пока не назначен', 'Әзірге белгіленбеген')}</h2>
        <p>${t('Устаза добавит урок, и он появится здесь.', 'Ұстаз сабақ қосқанда, ол осында шығады.')}</p>
        ${
          s.teacher.phone &&
          html`<div class="actions">
          <${Out} class="btn glassy on-dark" href=${whatsapp(s.teacher.phone)}><${Icon} name="whatsapp" /><span>${t('Написать устазе', 'Ұстазға жазу')}</span><//>
        </div>`
        }
      </article>
    `;
  const wait = l.starts_at - now;
  const live = wait <= 15 * MINUTE;
  const local = localTime(l.starts_at);
  const mins = Math.ceil(wait / MINUTE);
  return html`
    <article class="card glass dark lesson">
      <p class="eyebrow">${wait <= 0 ? t('Урок идёт', 'Сабақ жүріп жатыр') : t('Следующий урок', 'Келесі сабақ')}</p>
      ${cancelled}
      <h2>${cap(dayName(l.starts_at))}, ${time(l.starts_at)}</h2>
      <p class="lesson-meta">
        ${
          wait > 0 && wait < HOUR
            ? t(`через ${mins} ${plural(mins, 'минуту', 'минуты', 'минут')}`, `${mins} минуттан кейін`)
            : cap(dateFull(l.starts_at))
        }
        ${' · '}${s.class.kind === 'solo' ? t('индивидуально', 'жеке') : s.class.title}
      </p>
      ${local && html`<p class="lesson-meta">${t(`Время Астаны. У вас будет ${local}`, `Астана уақыты. Сізде ${local} болады`)}</p>`}
      ${l.moved && html`<p class="lesson-meta"><${Icon} name="repeat" />${t('Урок перенесён на это время', 'Сабақ осы уақытқа ауыстырылды')}</p>`}
      ${l.topic && html`<p class="lesson-topic"><span>${t('Тема', 'Тақырып')}</span>${l.topic}</p>`}
      ${
        l.away
          ? html`<div class="lesson-topic">
            <span>${t('Вы предупредили, что не придёте', 'Келмейтініңізді ескерттіңіз')}</span>${l.away_note}
            ${wishText(l) && html`<p class="wish-list">${wishText(l)}</p>`}
            ${
              wait > 0 &&
              html`${
                s.class.kind === 'solo' &&
                html`<button type="button" class="link on-dark" onClick=${() => ask(l)}>${l.wishes.length ? t('Изменить просьбу', 'Өтінішті өзгерту') : t('Предложить другое время', 'Басқа уақыт ұсыну')}</button>`
              }
              <${Coming} l=${l} class="link on-dark" />`
            }
          </div>`
          : ''
      }
      ${
        /* the lesson has begun: whatever she said before, the door is open */
        (!l.away || wait <= 0) &&
        html`<div class="actions">
            ${
              s.class.meet_url
                ? html`<${Out} class=${'btn ' + (live ? 'sand' : 'glassy on-dark')} href=${s.class.meet_url}>
                  <${Icon} name="video" /><span>${t('Войти на урок', 'Сабаққа кіру')}</span>
                <//>`
                : html`<p class="lesson-meta">${t('Ссылку на урок пришлёт устаза.', 'Сабақ сілтемесін ұстаз жібереді.')}</p>`
            }
            ${
              wait > 0 &&
              html`<button type="button" class="btn glassy on-dark" onClick=${() => ask(l)}>${cannot(s.class.kind === 'solo')}</button>`
            }
          </div>`
      }
    </article>
  `;
};

const lessonsLeft = (n) =>
  n > 0
    ? t(`${plural(n, 'Остался', 'Осталось', 'Осталось')} ${n} ${plural(n, 'урок', 'урока', 'уроков')}`, `${n} сабақ қалды`)
    : t('Оплаченных уроков не осталось', 'Төленген сабақ қалмады');

export const Today = () => {
  const s = useApp();
  const fresh = s.assignments.filter(unseen);
  const todo = toDo(s)
    .filter((a) => !unseen(a)) // a task to read again is shown once, with its new review
    .sort((a, b) => a.due.localeCompare(b.due));
  const percent = passportPercent(s.passport);
  const { left, last } = s.balance;
  return html`
    <${Head} eyebrow=${cap(dateFull(clock()))} title=${t(`Ассаляму алейкум, ${s.me.name}`, `Ассаламу алейкум, ${s.me.name}`)} />
    <div class="cols">
      <div class="stack">
        <${FreshNews} s=${s} />
        <${Lessons} s=${s} />
        ${
          fresh.length > 0 &&
          html`<section aria-labelledby="new-h">
          <h2 class="h3 sub" id="new-h">${t('Устаза разобрала ваше чтение', 'Ұстаз оқуыңызды талдады')}</h2>
          <div class="list">${fresh.map((a) => html`<${TaskRow} key=${a.id} a=${a} fresh=${true} />`)}</div>
        </section>`
        }
        <section aria-labelledby="todo-h">
          <h2 class="h3 sub" id="todo-h">${t('Задания к уроку', 'Сабаққа тапсырмалар')}</h2>
          ${
            todo.length
              ? html`<div class="list">${todo.map((a) => html`<${TaskRow} key=${a.id} a=${a} />`)}</div>`
              : s.assignments.length
                ? html`<${Empty}>${t('Всё сделано. Новые задания появятся после урока.', 'Бәрі орындалды. Жаңа тапсырмалар сабақтан кейін шығады.')}<//>`
                : html`<${Empty} icon="task">${t('Заданий пока нет. Первое появится после урока.', 'Әзірге тапсырма жоқ. Алғашқысы сабақтан кейін шығады.')}<//>`
          }
        </section>
      </div>
      <div class="stack">
        <${ReadingToday} s=${s} />
        ${
          last > 0 &&
          html`<article class="card glass">
          <div class="row"><h2 class="h3">${t('Пакет уроков', 'Сабақ пакеті')}</h2><b class="big">${Math.max(0, left)}<small> / ${Math.max(last, left)}</small></b></div>
          <${Meter} value=${(left / Math.max(last, left)) * 100} label=${lessonsLeft(left)} />
          <p class="hint">${lessonsLeft(left)}${left <= 1 ? t('. Пора продлить пакет.', '. Пакетті ұзартатын уақыт.') : ''}</p>
        </article>`
        }
        <a class="card glass tap" href="#/progress">
          <div class="row"><h2 class="h3">${t('Паспорт чтения', 'Оқу паспорты')}</h2><b class="big">${percent}<small>%</small></b></div>
          <${Meter} value=${percent} label=${t(`Паспорт чтения: ${percent}%`, `Оқу паспорты: ${percent}%`)} />
          <span class="link">${t('Что уже освоено', 'Не меңгерілді')}<${Icon} name="arrow" /></span>
        </a>
        <${ReadNews} s=${s} />
      </div>
    </div>
  `;
};

/* ───── homework ───── */
/* a deadline matters until the work is sent */
const when = (a) => {
  const [last] = a.recordings;
  if (toBeDone(a)) return dueText(a.due);
  if (!last) return t('выполнено', 'орындалды');
  return a.status === 'sent'
    ? t(`отправлено ${dateShort(last.created_at)}`, `жіберілген күні: ${dateShort(last.created_at)}`)
    : t(`принято ${dateShort(last.reviewed_at)}`, `қабылданған күні: ${dateShort(last.reviewed_at)}`);
};
const late = (a) => toBeDone(a) && a.due < new Date(clock() + 5 * HOUR).toISOString().slice(0, 10);
const Badge = ({ status }) => html`<span class=${'badge ' + status}>${taskStatus()[status]}</span>`;

const TaskRow = ({ a, fresh = false }) => html`
  <a class="card glass task-row tap" href=${'#/homework/' + a.id} data-task=${a.id}>
    <span class="task-ic"><${Icon} name=${fresh ? 'flag' : a.audio ? 'mic' : 'task'} /></span>
    <span class="task-text">
      <b>${a.title}</b>
      <small class=${late(a) ? 'late' : ''}>
        ${fresh ? t('Новый разбор', 'Жаңа талдау') : when(a)}
        ${!fresh && toBeDone(a) && a.steps.length > 0 ? ' · ' + t(`сделано ${a.ticks.length} из ${a.steps.length}`, `орындалған қадам: ${a.ticks.length}/${a.steps.length}`) : ''}
      </small>
    </span>
    ${a.status === 'redo' && html`<${Badge} status=${a.status} />`}
    <${Icon} name="right" />
  </a>
`;

export const Homework = ({ id }) => {
  const s = useApp();
  const one = id && s.assignments.find((a) => a.id === id);
  if (one) return html`<${Task} key=${one.id} a=${one} s=${s} />`;
  const groups = [
    [t('Сделать', 'Орындау керек'), toDo(s).sort((a, b) => a.due.localeCompare(b.due))],
    [t('На проверке', 'Тексерілуде'), s.assignments.filter((a) => a.status === 'sent')],
    [t('Готово', 'Дайын'), s.assignments.filter((a) => a.status === 'done')],
  ];
  return html`
    <${Head}
      title=${t('Домашние задания', 'Үй тапсырмалары')}
      lead=${t('Откройте задание, отметьте шаги и запишите чтение. Устаза разберёт его.', 'Тапсырманы ашып, қадамдарды белгілеп, оқуыңызды жазыңыз. Ұстаз оны талдайды.')}
    >
      <a class="btn glassy phone-only" href="#/materials"><${Icon} name="folder" /><span>${t('Файлы', 'Файлдар')}</span></a>
    <//>
    ${
      s.assignments.length === 0 &&
      html`<${Empty} icon="task">${t('Заданий пока нет. Первое появится после урока.', 'Әзірге тапсырма жоқ. Алғашқысы сабақтан кейін шығады.')}<//>`
    }
    ${groups.map(
      ([title, list], i) =>
        list.length > 0 &&
        html`<section key=${i} aria-labelledby=${'hw-' + i}>
          <h2 class="h3 sub" id=${'hw-' + i}>${title}</h2>
          <div class="list">${list.map((a) => html`<${TaskRow} key=${a.id} a=${a} fresh=${Boolean(unseen(a))} />`)}</div>
        </section>`,
    )}
  `;
};

const Send = ({ a, onSent }) => {
  const rec = useRecorder(a.id);
  /* a question asked with the recording that is being replaced is asked again */
  const [note, setNote] = useState(takes.get(a.id)?.note ?? (a.status === 'sent' ? a.recordings[0].note : ''));
  const file = useRef();
  useLayoutEffect(() => {
    if (takes.has(a.id)) takes.get(a.id).note = note;
  }, [rec.take, note]);
  const [send, busy] = useBusy(async () => {
    let id;
    try {
      ({ id } = await upload(rec.take.blob, rec.take.blob.name ?? 'recording'));
    } catch (err) {
      return toast(errorText(err), { bad: true });
    }
    const ok = await change(
      'POST',
      `/assignments/${a.id}/submit`,
      { file_id: id, seconds: rec.take.seconds, note },
      { done: t('Запись у устазы. Разбор придёт сюда.', 'Жазба ұстазда. Талдау осында келеді.') },
    );
    if (!ok) return;
    rec.reset();
    onSent();
  });
  if (rec.state === 'recording') return html`<${RecordingNow} rec=${rec} stopLabel=${t('Закончить', 'Аяқтау')} />`;
  if (rec.state === 'ready')
    return html`
      <div class="stack send">
        <p class="hint">${t('Послушайте себя перед отправкой.', 'Жібермес бұрын өзіңізді тыңдаңыз.')}</p>
        <${Player} src=${rec.take.url} seconds=${rec.take.seconds} label=${t('Ваша запись', 'Сіздің жазбаңыз')} />
        <div class="field">
          <label for="send-note">${t('Вопрос или замечание устазе', 'Ұстазға сұрақ немесе ескертпе')} <small>${t('необязательно', 'міндетті емес')}</small></label>
          <input class="input" id="send-note" type="text" maxlength="500" value=${note} onInput=${(e) => setNote(e.target.value)} />
        </div>
        <div class="actions">
          <button type="button" class="btn" aria-busy=${String(busy)} onClick=${send}><${Icon} name="arrow" /><span>${t('Отправить устазе', 'Ұстазға жіберу')}</span></button>
          <button type="button" class="btn glassy" disabled=${busy} onClick=${rec.reset}><${Icon} name="repeat" /><span>${t('Записать заново', 'Қайта жазу')}</span></button>
        </div>
      </div>
    `;
  return html`
    <div class="stack send">
      <div class="actions">
        <button type="button" class="btn lg" aria-busy=${String(rec.state === 'asking')} onClick=${rec.start}>
          <${Icon} name="mic" /><span>${t('Записать чтение', 'Оқуды жазу')}</span>
        </button>
        <button type="button" class="btn glassy lg" onClick=${() => file.current.click()}><${Icon} name="upload" /><span>${t('Готовый файл', 'Дайын файл')}</span></button>
        <input
          ref=${file}
          type="file"
          accept="audio/*,.m4a,.mp3,.ogg,.opus,.wav,.aac"
          hidden
          onChange=${(e) => {
            if (e.target.files[0]) rec.use(e.target.files[0]);
            e.target.value = '';
          }}
        />
      </div>
      ${rec.error && html`<p class="error" role="alert">${rec.error}</p>`}
    </div>
  `;
};

/** What the teacher said about one recording. */
const Review = ({ r, control, teacher }) => {
  const m = marks();
  const { review } = r;
  const letters = !teacher && (review.marks.letters === 'again' || review.moments.some((x) => x.mark === 'letters'));
  return html`
    <div class="review">
      ${
        Object.keys(review.marks).length > 0 &&
        html`<ul class="marks">
        ${Object.entries(review.marks).map(
          ([k, v]) => html`<li key=${k} class=${v}><${Icon} name=${v === 'ok' ? 'check' : 'repeat'} /><span>${m[k][v]}</span></li>`,
        )}
      </ul>`
      }
      ${
        review.moments.length > 0 &&
        html`<p class="mini">${t('Нажмите, чтобы услышать это место', 'Осы жерді тыңдау үшін басыңыз')}</p>
        <${Moments} moments=${review.moments} control=${control} />`
      }
      ${review.comment && html`<p class="quote-text">${review.comment}</p>`}
      ${
        review.voice &&
        html`<p class="mini">${t('Голосовой ответ устазы', 'Ұстаздың дауыстық жауабы')}</p>
        <${Player} fileId=${review.voice.file_id} seconds=${review.voice.seconds} label=${t('Голосовой ответ устазы', 'Ұстаздың дауыстық жауабы')} />`
      }
      ${
        letters &&
        html`<a class="link" href="#/practice"><${Icon} name="cube" /><span>${t('Посмотреть букву в 3D', 'Әріпті 3D-де көру')}</span></a>`
      }
    </div>
  `;
};

/** One recording with its review. `teacher`: she looks at it on the student's page. */
export const Recording = ({ r, n, of, teacher = false }) => {
  const control = useRef();
  return html`
    <article class=${'recording card' + (teacher ? '' : ' glass')} data-recording=${r.id}>
      <div class="row"><${teacher ? 'h3' : 'h2'} class="h3">${of > 1 ? t(`Запись ${n}`, `${n}-жазба`) : t('Запись', 'Жазба')}<//><span class="hint">${dateShort(r.created_at)}, ${time(r.created_at)}</span></div>
      <${Player} fileId=${r.file_id} seconds=${r.seconds} moments=${r.review?.moments} control=${control} />
      ${r.note && html`<p class="hint">${teacher ? t('Вопрос ученицы: ', 'Шәкірттің сұрағы: ') : t('Вопрос устазе: ', 'Ұстазға сұрақ: ')}${r.note}</p>`}
      ${
        r.review
          ? html`<${Review} r=${r} control=${control} teacher=${teacher} />`
          : teacher
            ? html`<a class="link" href=${'#/review/' + r.id}>${t('Разобрать запись', 'Жазбаны талдау')}<${Icon} name="arrow" /></a>`
            : html`<p class="hint">${t('Устаза ещё не послушала.', 'Ұстаз әлі тыңдаған жоқ.')}</p>`
      }
    </article>
  `;
};

const Task = ({ a, s }) => {
  const [again, setAgain] = useState(takes.has(a.id));
  const [sure, ask] = useState(false);
  const fresh = unseen(a);
  /* the teacher has accepted it meanwhile: another recording is not needed any more */
  useEffect(() => {
    if (a.status === 'done') takes.delete(a.id);
    if (a.status !== 'sent') setAgain(false);
  }, [a.status]);
  useEffect(() => {
    if (fresh) change('POST', `/submissions/${fresh.id}/seen`);
  }, [fresh?.id]);
  /* ticks answer at once and are saved behind the scenes, one after another; without a network they wait for it */
  const [ticks, setTicks] = useState(a.ticks);
  const [offline, setOffline] = useState(false);
  const saving = useRef(Promise.resolve());
  const wanted = useRef(null);
  const save = () =>
    (saving.current = saving.current.then(async () => {
      const now = wanted.current;
      if (!now) return;
      const ok = await change('PUT', `/assignments/${a.id}/ticks`, { ticks: now }, { onError: (err) => err.code === 'network' });
      if (ok && wanted.current === now) wanted.current = null;
      setOffline(!ok);
    }));
  const tick = (i, on) => {
    wanted.current = on ? [...ticks, i] : ticks.filter((x) => x !== i);
    setTicks(wanted.current);
    save();
  };
  useEffect(() => {
    addEventListener('online', save);
    return () => removeEventListener('online', save);
  }, []);
  const finish = async () => {
    await saving.current;
    return change('POST', `/assignments/${a.id}/complete`, undefined, {
      done: t('Задание выполнено. МашаАллах!', 'Тапсырма орындалды. МашаАллаһ!'),
    });
  };
  const open = a.status === 'new' || a.status === 'redo';
  const files = s.materials.filter((m) => a.material_ids.includes(m.id));
  const [last, ...older] = a.recordings.map(
    (r, i) => html`<${Recording} key=${r.id} r=${r} n=${a.recordings.length - i} of=${a.recordings.length} />`,
  );

  const steps =
    a.steps.length > 0 &&
    html`<section key="steps" class="card glass" aria-labelledby="steps-h">
      <h2 class="h3" id="steps-h">${t('Шаги', 'Қадамдар')}</h2>
      <ul class="todo">
        ${a.steps.map(
          (step, i) => html`
            <li key=${i}>
              <${Check} checked=${ticks.includes(i)} disabled=${!open} onChange=${(on) => tick(i, on)}>${step}<//>
            </li>
          `,
        )}
      </ul>
      ${offline && html`<p class="hint" role="status">${t('Нет связи. Отметки сохранятся, когда она появится.', 'Байланыс жоқ. Белгілер ол пайда болғанда сақталады.')}</p>`}
    </section>`;
  const attached =
    files.length > 0 &&
    html`<section key="files" aria-labelledby="files-h">
      <h2 class="h3 sub" id="files-h">${t('К этому заданию', 'Осы тапсырмаға')}</h2>
      <${MaterialList} list=${files} />
    </section>`;
  /* one place for the recorder in every state of the task: a review that comes in the middle does not cut her off */
  const answer =
    (open || (a.status === 'sent' && again)) &&
    html`<section key="answer" class="card glass" aria-labelledby="send-h">
      <h2 class="h3" id="send-h">
        ${a.status === 'sent' ? t('Новая запись вместо прежней', 'Бұрынғысының орнына жаңа жазба') : !a.audio ? t('Когда всё сделано', 'Бәрі орындалғанда') : a.status === 'redo' ? t('Прочитайте ещё раз', 'Тағы бір рет оқыңыз') : t('Ваше чтение', 'Сіздің оқуыңыз')}
      </h2>
      ${
        a.audio
          ? html`<${Send} a=${a} onSent=${() => setAgain(false)} />`
          : html`<div class="actions">
            <${Action} icon="check" run=${() => (a.steps.length && !ticks.length ? ask(true) : finish())}>${t('Готово', 'Дайын')}<//>
          </div>`
      }
    </section>`;
  const waiting =
    a.status === 'sent' &&
    !again &&
    html`<section key="waiting" class="card glass">
      <p>${t('Запись у устазы. Обычно разбор приходит до следующего урока.', 'Жазба ұстазда. Әдетте талдау келесі сабаққа дейін келеді.')}</p>
      <button type="button" class="link" onClick=${() => setAgain(true)}><${Icon} name="repeat" /><span>${t('Заменить запись', 'Жазбаны ауыстыру')}</span></button>
    </section>`;

  /* a new task begins with its steps; once there is a recording, what the teacher said comes first */
  const main = a.recordings.length ? [last, answer, waiting, ...older] : [steps, answer];
  const side = a.recordings.length ? [steps, attached] : [attached];
  return html`
    <${Head} back=${['homework', t('Все задания', 'Барлық тапсырма')]} title=${a.title}>
      <${Badge} status=${a.status} />
      ${open && html`<span class=${'hint' + (late(a) ? ' late' : '')}>${dueText(a.due)}</span>`}
    <//>
    <div class=${side.some(Boolean) ? 'cols' : 'narrow'}>
      <div class="stack">${main}</div>
      ${side.some(Boolean) && html`<div class="stack">${side}</div>`}
    </div>
    ${
      sure &&
      html`<${Confirm}
      title=${t('Всё сделано?', 'Бәрі орындалды ма?')}
      text=${t('Ни один шаг не отмечен. Устаза увидит задание выполненным.', 'Бірде-бір қадам белгіленбеген. Ұстаз тапсырманы орындалды деп көреді.')}
      yes=${t('Да, всё сделано', 'Иә, бәрі орындалды')}
      danger=${false}
      run=${finish}
      onClose=${() => ask(false)}
    />`
    }
  `;
};

/* ───── practice: the 3D mouth and throat of the full site ───── */
/* l: the letter to show, or nothing for a look around */
const Model = ({ l }) => {
  const box = useRef();
  const visit = useMemo(() => l && Math.random(), [l]);
  const [failed, fail] = useState(false);
  const lang = getLang();
  useEffect(() => {
    const stop = new AbortController();
    import('../../site/js/features/makhraj-viewer.js').then(
      ({ makhrajViewerHtml, mountMakhrajViewer }) => {
        if (stop.signal.aborted) return;
        const params = { initialPoint: l?.point, initialLip: l?.id === 'waw' ? 1 : 0, visit };
        box.current.innerHTML = makhrajViewerHtml(params);
        mountMakhrajViewer(box.current, stop.signal, params);
      },
      () => fail(true),
    );
    return () => stop.abort();
  }, [lang, l]);
  return html`
    ${
      failed
        ? html`<${Empty} icon="cube">${t('Модель не загрузилась. Проверьте интернет и обновите страницу.', 'Модель жүктелмеді. Интернетті тексеріп, бетті жаңартыңыз.')}<//>`
        : html`<h2 class="sr">${t('Модель рта и горла', 'Ауыз бен көмей моделі')}</h2>
          <div class="card glass viewer" ref=${box}></div>`
    }
  `;
};

/* id: 'trainer', or a letter to show in the model */
export const Practice = ({ id }) => {
  const trainer = id === 'trainer';
  return html`
    <${Head}
      title=${trainer ? t('Тренажёр букв', 'Әріп жаттықтырғышы') : t('Откуда выходит каждая буква', 'Әр әріп қайдан шығады')}
      lead=${
        trainer
          ? t('Две минуты в день, и буквы больше не путаются.', 'Күніне екі минут, сонда әріптер шатаспайды.')
          : t(
              'Выберите букву и посмотрите её место. Модель можно вращать и приближать.',
              'Әріпті таңдап, орнын қараңыз. Модельді айналдыруға және жақындатуға болады.',
            )
      }
    />
    <${Seg}
      label=${t('Что показать', 'Нені көрсету')}
      value=${trainer}
      onChange=${(v) => (location.hash = v ? '#/practice/trainer' : '#/practice')}
      options=${[
        [false, t('3D-модель', '3D модель')],
        [true, t('Тренажёр', 'Жаттықтырғыш')],
      ]}
    />
    ${trainer ? html`<${Trainer} />` : html`<${Model} l=${letter(id)} />`}
  `;
};

/* ───── progress ───── */
export const Passport = ({ passport, onChange }) => html`
  <ul class=${'passport' + (onChange ? ' edit' : '')}>
    ${rules().map(([id, name]) => {
      const level = passport[id] ?? 0;
      return html`<li key=${id}>
        <span>${name}</span>
        ${
          onChange
            ? html`<div class="level" role="group" aria-label=${name}>
              ${levels().map(
                (text, i) =>
                  html`<button key=${i} type="button" class=${'lv' + i} aria-pressed=${String(level === i)} onClick=${() => level !== i && onChange(id, i)}>
                    ${text}
                  </button>`,
              )}
            </div>`
            : html`<span class=${'lv lv' + level}>${levels()[level]}</span>`
        }
      </li>`;
    })}
  </ul>
`;

export const LessonHistory = ({ lessons }) => {
  const now = clock();
  const past = lessons.filter((l) => l.mine || (l.status === 'cancelled' && l.starts_at < now)).reverse();
  if (!past.length) return html`<p class="hint">${t('Здесь появятся прошедшие уроки.', 'Мұнда өткен сабақтар шығады.')}</p>`;
  return html`<ul class="history">
    ${past.map(
      (l) =>
        html`<li key=${l.id}>
          <span class="history-date">${dateShort(l.starts_at)}</span>
          <span class="history-text">${l.topic || t('Урок', 'Сабақ')}</span>
          <span class=${'tag ' + (l.mine ?? 'off')}>${l.mine ? attendance()[l.mine] : l.holiday ? t('Каникулы', 'Демалыс') : t('Отменён', 'Болмады')}</span>
        </li>`,
    )}
  </ul>`;
};

export const Progress = () => {
  const s = useApp();
  const percent = passportPercent(s.passport);
  const held = s.lessons.filter((l) => l.mine === 'here').length;
  const minutes = s.assignments.flatMap((a) => a.recordings).reduce((n, r) => n + r.seconds, 0);
  const reviewed = s.assignments.flatMap((a) => a.recordings).filter((r) => r.review).length;
  return html`
    <${Head}
      title=${t('Паспорт чтения', 'Оқу паспорты')}
      lead=${t('Устаза отмечает здесь каждую тему, когда она получается в чтении.', 'Тақырып оқуда шыға бастағанда, ұстаз оны осында белгілейді.')}
    >
      <a class="btn glassy" href="#/summary"><${Icon} name="print" /><span>${t('Отчёт', 'Есеп')}</span></a>
    <//>
    <div class="stats">
      <div class="card glass stat"><b class="big">${percent}<small>%</small></b><span>${t('паспорт', 'паспорт')}</span></div>
      <div class="card glass stat"><b class="big">${held}</b><span>${plural(held, 'урок', 'урока', 'уроков', 'сабақ')} ${t('за два месяца', 'екі айда')}</span></div>
      <div class="card glass stat"><b class="big">${reviewed}</b><span>${plural(reviewed, 'разбор получен', 'разбора получено', 'разборов получено', 'талдау алынды')}</span></div>
      <div class="card glass stat"><b class="big">${duration(minutes)}</b><span>${t('чтения записано', 'оқу жазылды')}</span></div>
    </div>
    <div class="cols">
      <article class="card glass"><${Meter} value=${percent} label=${t(`Паспорт чтения: ${percent}%`, `Оқу паспорты: ${percent}%`)} /><${Passport} passport=${s.passport} /></article>
      <div class="stack">
      ${s.certificates.length > 0 && html`<section class="card glass" aria-labelledby="cert-h"><h2 class="h3" id="cert-h">${t('Сертификаты', 'Сертификаттар')}</h2><${Certificates} list=${s.certificates} /></section>`}
      <article class="card glass">
        <h2 class="h3">${t('Уроки', 'Сабақтар')}</h2>
        ${s.class.slots.length > 0 && html`<p class="hint">${t('Расписание: ', 'Кесте: ')}${slotsText(s.class.slots)}</p>`}
        <${LessonHistory} lessons=${s.lessons} />
      </article>
      </div>
    </div>
  `;
};

export const Materials = () => {
  const s = useApp();
  return html`
    <${Head}
      title=${t('Файлы и ссылки', 'Файлдар мен сілтемелер')}
      lead=${t('Конспекты, схемы и аудио остаются у вас после урока.', 'Конспектілер, сызбалар мен аудио сабақтан кейін өзіңізде қалады.')}
    />
    ${
      s.materials.length
        ? html`<${MaterialList} list=${s.materials} />`
        : html`<${Empty} icon="folder">${t('Здесь появятся файлы от устазы.', 'Мұнда ұстаздың файлдары шығады.')}<//>`
    }
  `;
};
