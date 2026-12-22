/* The teacher's day and week: what is next, what needs attention, and everything that can happen to a lesson. */
import {
  atTime,
  cap,
  change,
  clock,
  dateFull,
  dateShort,
  DAY,
  dayName,
  dayOf,
  daysText,
  daysTo,
  HOUR,
  html,
  Icon,
  MINUTE,
  plural,
  startOf,
  t,
  time,
  toast,
  useApp,
  useState,
  useTick,
  weekdayOf,
} from './lib.js';
import { Action, Area, Dialog, Empty, Head, Input, Out, Seg, Select, Submit, useForm } from './ui.js';
import { attendance, weekdaysShort } from './text.js';
import { NewTask } from './tasks.js';
import { News } from './news.js';

const LESSON = 50 * MINUTE;
export const active = (s) => s.students.filter((x) => !x.archived);
export const byId = (list, id) => list.find((x) => x.id === id);

/** Who a lesson is with: her name, or the group's title. */
export const lessonName = (s, l) => {
  if (l.group) return l.group;
  const student = s.students.find((x) => x.class_id === l.class_id) ?? byId(s.students, l.people[0]?.id);
  return student?.name ?? t('Урок', 'Сабақ');
};
const members = (s, l) => {
  const now = active(s).filter((x) => x.class_id === l.class_id);
  /* those who have left the class since, but had this lesson */
  const before = l.people.filter((p) => !now.some((x) => x.id === p.id)).map((p) => byId(s.students, p.id));
  return [...now, ...before.filter(Boolean)];
};
const awayOf = (s, l) => l.people.filter((p) => p.away_at && !p.status).map((p) => ({ ...p, name: byId(s.students, p.id)?.name ?? '' }));
export const homeworkDue = (s, classId) => {
  const next = s.lessons.find((l) => l.class_id === classId && l.status === 'planned' && l.starts_at > clock() + HOUR);
  return dayOf(next?.starts_at ?? clock() + 3 * DAY);
};

/* ───── finishing a lesson ───── */
const Finish = ({ s, l, onClose, onDone }) => {
  const people = members(s, l);
  const initial = (p) => {
    const mark = l.people.find((x) => x.id === p.id);
    if (mark?.status) return mark.status;
    /* nothing is chosen for someone who was not in the class yet, or was left out when the lesson was marked */
    if (l.status === 'done' || (l.group && !mark && p.class_since > l.starts_at)) return null;
    if (!mark?.away_at) return 'here';
    /* the academy's rule: said 24 hours before, the lesson is not counted */
    return l.starts_at - mark.away_at >= DAY ? 'excused' : 'missed';
  };
  const form = useForm({ topic: l.topic, people: Object.fromEntries(people.map((p) => [p.id, initial(p)])) }, async (v, fail) => {
    const ok = await change(
      'POST',
      `/lessons/${l.id}/finish`,
      { topic: v.topic, people: Object.entries(v.people).flatMap(([id, status]) => (status ? { id, status } : [])) },
      { onError: fail },
    );
    if (ok) onDone();
  });
  const names = attendance();
  return html`
    <form class="form" onSubmit=${form.submit} novalidate>
      <fieldset class="field" data-field="people">
        <legend>${people.length > 1 ? t('Кто был на уроке', 'Сабақта кім болды') : t('Как прошёл урок', 'Сабақ қалай өтті')}</legend>
        ${people.map(
          (p) => html`
            <div class="attend" key=${p.id}>
              ${people.length > 1 && html`<b>${p.name}</b>`}
              <${Seg}
                label=${p.name}
                value=${form.v.people[p.id]}
                onChange=${(status) => form.set('people', { ...form.v.people, [p.id]: status })}
                options=${[
                  ['here', names.here],
                  ['missed', names.missed],
                  ['excused', names.excused],
                ]}
              />
            </div>
          `,
        )}
        ${
          form.error?.field === 'people'
            ? html`<p class="error" role="alert">${form.error.text}</p>`
            : html`<p class="hint">${t('«Предупредила»: урок не списывается с пакета.', '«Ескертті»: сабақ пакеттен есептелмейді.')}</p>`
        }
      </fieldset>
      <${Input} form=${form} name="topic" label=${t('Тема урока', 'Сабақ тақырыбы')} optional=${true} type="text" maxlength="300" placeholder=${t('Например: мадд, аяты 1-4', 'Мысалы: мәд, 1-4 аяттар')} />
      <div class="actions end">
        <button type="button" class="btn glassy" onClick=${onClose}>${t('Отмена', 'Болдырмау')}</button>
        <${Submit} form=${form}>${t('Сохранить', 'Сақтау')}<//>
      </div>
    </form>
  `;
};

const Move = ({ s, l, onClose }) => {
  const form = useForm({ day: dayOf(l.starts_at), time: time(l.starts_at) }, async (v, fail) => {
    if (!v.day || !v.time) return form.setError({ text: t('Выберите день и время.', 'Күн мен уақытты таңдаңыз.') });
    const ok = await change('PATCH', `/lessons/${l.id}`, { starts_at: atTime(v.day, v.time) }, { onError: fail });
    if (!ok) return;
    toast(
      t(
        `Урок перенесён: ${dateShort(atTime(v.day, v.time))}, ${v.time}`,
        `Сабақ ауыстырылды: ${dateShort(atTime(v.day, v.time))}, ${v.time}`,
      ),
    );
    onClose();
  });
  return html`
    <form class="form" onSubmit=${form.submit} novalidate>
      <${When} form=${form} s=${s} except=${l.id} />
      <div class="actions end">
        <button type="button" class="btn glassy" onClick=${onClose}>${t('Отмена', 'Болдырмау')}</button>
        <${Submit} form=${form}>${t('Перенести', 'Ауыстыру')}<//>
      </div>
    </form>
  `;
};

/** What stands in the way of a lesson at this time: another lesson, or a break; or ''. */
const busy = (s, at, except) => {
  const clash = s.lessons.find((x) => x.id !== except && x.status === 'planned' && Math.abs(x.starts_at - at) < LESSON);
  if (clash) return `${lessonName(s, clash)}, ${time(clash.starts_at)}`;
  return s.breaks.some((b) => b.first <= dayOf(at) && dayOf(at) <= b.last) ? t('каникулы', 'демалыс') : '';
};

/** Day and time, with a word about what is there already. */
const When = ({ form, s, except }) => {
  const taken = form.v.day && form.v.time && busy(s, atTime(form.v.day, form.v.time), except);
  return html`
    <div class="two">
      <${Input} form=${form} name="day" label=${t('День', 'Күні')} type="date" required />
      <${Input} form=${form} name="time" label=${t('Время, Астана', 'Уақыты, Астана')} type="time" required />
    </div>
    ${form.error?.field === 'starts_at' && html`<p class="error" role="alert">${form.error.text}</p>`}
    ${
      taken &&
      form.error?.field !== 'starts_at' &&
      html`<p class="note warn">${t(`Это время занято: ${taken}.`, `Бұл уақыт бос емес: ${taken}.`)}</p>`
    }
  `;
};

/** The student cannot come and asks for another time: one press moves the lesson. onDone: after an answer. */
const Wishes = ({ s, l, onDone = () => {} }) => {
  const p = l.people.find((x) => x.wishes.length);
  const move = async (at) => {
    const ok = await change(
      'POST',
      `/lessons/${l.id}/accept`,
      { starts_at: at },
      { done: t(`Урок перенесён: ${dateShort(at)}, ${time(at)}`, `Сабақ ауыстырылды: ${dateShort(at)}, ${time(at)}`) },
    );
    if (ok) onDone();
  };
  return html`
    <div class="wishes">
      <div class="actions">
        ${p.wishes.map((at) => {
          const taken = busy(s, at, l.id);
          const past = at < clock();
          return html`<${Action} key=${at} class=${'btn sm' + (taken ? ' glassy' : '')} icon="check" disabled=${past} run=${() => move(at)}>
            ${cap(dayName(at))}, ${time(at)}${past ? t(' (прошло)', ' (өтіп кетті)') : taken ? t(` (занято: ${taken})`, ` (бос емес: ${taken})`) : ''}
          <//>`;
        })}
        <${Action} class="btn sm glassy" run=${async () => (await change('POST', `/lessons/${l.id}/refuse`, { wishes: p.wishes }, { done: t('Ученица увидит, что время не подошло.', 'Шәкірт уақыттың сай келмегенін көреді.') })) && onDone()}>${t('Не подходит', 'Сай келмейді')}<//>
      </div>
    </div>
  `;
};
/* the request waits for an answer while the lesson, or one of the times she has named, is still ahead */
const asked = (l) => l.status === 'planned' && l.people.some((p) => p.wishes.length && Math.max(l.starts_at, ...p.wishes) > clock());

export const LessonDialog = ({ id, onClose, mode: first = 'look' }) => {
  const s = useApp();
  const [mode, setMode] = useState(first); // look | finish | move | task
  const l = byId(s.lessons, id);
  if (!l) return null;
  const c = byId(s.classes, l.class_id);
  const people = members(s, l);
  const over = l.starts_at + LESSON < clock();
  const canFinish = people.length > 0 && l.starts_at < clock() + HOUR;
  const canStart = c?.meet_url && daysTo(l.starts_at) >= 0;
  const title = `${lessonName(s, l)}, ${dayName(l.starts_at)}, ${time(l.starts_at)}`;
  const names = attendance();
  if (mode === 'task') return html`<${NewTask} students=${people.map((p) => p.id)} due=${homeworkDue(s, l.class_id)} onClose=${onClose} />`;
  return html`
    <${Dialog} title=${cap(title)} onClose=${onClose}>
      ${
        mode === 'finish' &&
        html`<${Finish}
        s=${s}
        l=${l}
        onClose=${() => (first === 'finish' ? onClose() : setMode('look'))}
        onDone=${() => {
          onClose();
          toast(t('Урок отмечен.', 'Сабақ белгіленді.'), {
            action: { label: t('Задать домашнее', 'Үй тапсырмасын беру'), run: () => openTask(people, homeworkDue(s, l.class_id)) },
          });
        }}
      />`
      }
      ${mode === 'move' && html`<${Move} s=${s} l=${l} onClose=${onClose} />`}
      ${
        mode === 'look' &&
        html`
        <div class="stack">
          <p class="hint">
            ${cap(dateFull(l.starts_at))}${
              l.planned_at && l.planned_at !== l.starts_at
                ? t(
                    `. Перенесён с ${dateShort(l.planned_at)}, ${time(l.planned_at)}`,
                    `. ${dateShort(l.planned_at)}, ${time(l.planned_at)} сабағынан ауыстырылған`,
                  )
                : ''
            }
          </p>
          ${l.topic && html`<p><b>${t('Тема: ', 'Тақырып: ')}</b>${l.topic}</p>`}
          <ul class="history">
            ${people.map((p) => {
              const mark = l.people.find((x) => x.id === p.id);
              return html`<li key=${p.id}>
                <a class="history-text strong" href=${'#/students/' + p.id} onClick=${onClose}>${p.name}<${Icon} name="right" /></a>
                ${mark?.status && html`<span class=${'tag ' + mark.status}>${names[mark.status]}</span>`}
                ${
                  mark?.away_at &&
                  !mark.status &&
                  html`<span class="tag missed">${l.starts_at - mark.away_at >= DAY ? t('Не сможет', 'Келе алмайды') : t('Не сможет, сказала поздно', 'Келе алмайды, кеш айтты')}</span>`
                }
                ${mark?.away_note && html`<p class="hint full">${mark.away_note}</p>`}
              </li>`;
            })}
          </ul>
          ${l.status === 'cancelled' && html`<p class="note">${l.holiday ? t('В этот день каникулы.', 'Бұл күні демалыс.') : t('Урок отменён.', 'Сабақ болмайды.')}</p>`}
          ${asked(l) && html`<div class="note"><p>${t('Просит перенести на другое время:', 'Басқа уақытқа ауыстыруды сұрайды:')}</p><${Wishes} s=${s} l=${l} onDone=${onClose} /></div>`}
          <div class="actions">
            ${
              l.status === 'planned' &&
              html`
              ${canFinish && html`<button type="button" class=${'btn' + (over || !canStart ? '' : ' glassy')} onClick=${() => setMode('finish')}><${Icon} name="check" /><span>${t('Урок прошёл', 'Сабақ өтті')}</span></button>`}
              ${canStart && html`<${Out} class=${'btn' + (over ? ' glassy' : '')} href=${c.meet_url}><${Icon} name="video" /><span>${t('Начать урок', 'Сабақты бастау')}</span><//>`}
              <button type="button" class="btn glassy" onClick=${() => setMode('move')}><${Icon} name="repeat" /><span>${t('Перенести', 'Ауыстыру')}</span></button>
              <${Action} class="btn glassy" icon="close" run=${async () => (await change('PATCH', `/lessons/${l.id}`, { status: 'cancelled' }, { done: t('Урок отменён.', 'Сабақ болмайды.') })) && onClose()}>
                ${t('Отменить урок', 'Сабақты болдырмау')}
              <//>
            `
            }
            ${
              l.status === 'cancelled' &&
              html`<${Action} icon="repeat" run=${async () => (await change('PATCH', `/lessons/${l.id}`, { status: 'planned' }, { done: t('Урок снова в расписании.', 'Сабақ кестеге қайтарылды.') })) && onClose()}>
              ${t('Вернуть урок', 'Сабақты қайтару')}
            <//>`
            }
            ${
              l.status === 'done' &&
              html`
              <button type="button" class="btn" onClick=${() => setMode('task')}><${Icon} name="task" /><span>${t('Задать домашнее', 'Үй тапсырмасын беру')}</span></button>
              <button type="button" class="btn glassy" onClick=${() => setMode('finish')}><${Icon} name="edit" /><span>${t('Исправить', 'Түзету')}</span></button>
              <${Action} class="btn glassy" icon="repeat" run=${async () => (await change('POST', `/lessons/${l.id}/reopen`, undefined, { done: t('Отметка снята.', 'Белгі алынды.') })) && onClose()}>
                ${t('Снять отметку', 'Белгіні алу')}
              <//>
            `
            }
          </div>
        </div>
      `
      }
    <//>
  `;
};

/* The "give homework" button of a message lives longer than the window it came from, so the window is opened from here */
let openTask = () => {};
export const TaskOpener = () => {
  const [task, setTask] = useState(null);
  openTask = (people, due) => setTask({ students: people.map((p) => p.id), due });
  return task && html`<${NewTask} students=${task.students} due=${task.due} onClose=${() => setTask(null)} />`;
};

const LessonRow = ({ s, l, onOpen, onFinish }) => {
  const c = byId(s.classes, l.class_id);
  const now = clock();
  const over = l.starts_at + LESSON < now;
  const live = !over && l.starts_at < now + 15 * MINUTE;
  const away = awayOf(s, l);
  return html`
    <li class=${'card glass slot ' + l.status} data-lesson=${l.id}>
      <button type="button" class="slot-main" onClick=${onOpen}>
        <span class="slot-time"><b>${time(l.starts_at)}</b></span>
        <span class="slot-who">
          <b>${lessonName(s, l)}</b>
          <small>
            ${
              l.status === 'done'
                ? l.topic || t('Урок прошёл', 'Сабақ өтті')
                : l.status === 'cancelled'
                  ? l.holiday
                    ? t('Каникулы', 'Демалыс')
                    : t('Отменён', 'Болмайды')
                  : c?.kind === 'group'
                    ? `${members(s, l).length} ${plural(members(s, l).length, 'ученица', 'ученицы', 'учениц', 'шәкірт')}`
                    : t('Индивидуально', 'Жеке')
            }
          </small>
          ${away.length > 0 && html`<small class="late">${t('Не сможет: ', 'Келе алмайды: ')}${away.map((a) => a.name).join(', ')}</small>`}
        </span>
      </button>
      ${
        l.status === 'done'
          ? html`<span class="tag here"><${Icon} name="check" />${t('Отмечен', 'Белгіленді')}</span>`
          : l.status === 'planned' &&
            (over
              ? members(s, l).length > 0 &&
                html`<button type="button" class="btn sm" onClick=${onFinish}><${Icon} name="check" /><span>${t('Отметить', 'Белгілеу')}</span></button>`
              : c?.meet_url &&
                html`<${Out} class=${'btn sm' + (live ? '' : ' glassy')} href=${c.meet_url}><${Icon} name="video" /><span>${t('Начать', 'Бастау')}</span><//>`)
      }
    </li>
  `;
};

/* ───── today ───── */
/** What needs a look, one row for each student: { id, name, icon, text }. */
const attention = (s) =>
  active(s)
    .map((x) => {
      const out = [];
      if (!x.joined)
        out.push([
          'link',
          x.invited
            ? t('ещё не открыла приглашение', 'шақыруды әлі ашпады')
            : t('ещё не вошла, ссылка устарела', 'әлі кірмеді, сілтеме ескірген'),
        ]);
      if (!x.balance.paid && x.balance.used > 0)
        out.push([
          'wallet',
          t(
            `${plural(x.balance.used, 'проведён', 'проведено', 'проведено')} ${x.balance.used} ${plural(x.balance.used, 'урок', 'урока', 'уроков')}, оплаты нет`,
            `${x.balance.used} сабақ өтті, төлем жазылмаған`,
          ),
        ]);
      if (x.balance.paid > 0 && x.balance.left <= 1)
        out.push([
          'wallet',
          x.balance.left > 0 ? t('остался 1 урок в пакете', 'пакетте 1 сабақ қалды') : t('пакет закончился', 'пакет бітті'),
        ]);
      const overdue = s.open.filter((a) => a.student_id === x.id && a.due < dayOf(clock()) && a.status !== 'sent').length;
      if (overdue)
        out.push([
          'task',
          t(`${overdue} ${plural(overdue, 'задание', 'задания', 'заданий')} после срока`, `мерзімі өткен ${overdue} тапсырма`),
        ]);
      return { id: x.id, name: x.name, icon: out[0]?.[0], text: out.map(([, text]) => text).join(', ') };
    })
    .filter((x) => x.icon);

export const Today = () => {
  const s = useApp();
  useTick();
  const [dialog, show] = useState(null); // { id, mode }
  const today = s.lessons.filter((l) => daysTo(l.starts_at) === 0);
  const forgotten = s.lessons.filter((l) => l.status === 'planned' && daysTo(l.starts_at) < 0 && members(s, l).length);
  const next = s.lessons.filter((l) => l.status === 'planned' && daysTo(l.starts_at) > 0).slice(0, 4);
  const waiting = s.queue.length;
  const wishes = s.lessons.filter(asked);
  const list = attention(s);
  const row = (l) =>
    html`<${LessonRow} key=${l.id} s=${s} l=${l} onOpen=${() => show({ id: l.id })} onFinish=${() => show({ id: l.id, mode: 'finish' })} />`;
  if (!active(s).length)
    return html`
      <${Head} eyebrow=${cap(dateFull(clock()))} title=${t(`Ассаляму алейкум, ${s.me.name}`, `Ассаламу алейкум, ${s.me.name}`)} />
      <${Empty} icon="people">
        <p>
          ${t(
            'Начните с первой ученицы: имя, программа и время уроков. Она получит личную ссылку и сама придумает пароль.',
            'Алғашқы шәкірттен бастаңыз: есімі, бағдарламасы және сабақ уақыты. Ол жеке сілтеме алып, құпиясөзін өзі ойлап табады.',
          )}
        </p>
        <a class="btn" href="#/students/new"><${Icon} name="plus" /><span>${t('Добавить ученицу', 'Шәкірт қосу')}</span></a>
      <//>
    `;
  return html`
    <${Head} eyebrow=${cap(dateFull(clock()))} title=${t(`Ассаляму алейкум, ${s.me.name}`, `Ассаламу алейкум, ${s.me.name}`)} />
    <div class="cols">
      <div class="stack">
        ${
          forgotten.length > 0 &&
          html`<section aria-labelledby="past-h">
          <h2 class="h3 sub" id="past-h">${t('Отметьте прошедшие уроки', 'Өткен сабақтарды белгілеңіз')}</h2>
          <ul class="list">
            ${forgotten.map(
              (l) => html`
                <li class="card glass slot" key=${l.id} data-lesson=${l.id}>
                  <button type="button" class="slot-main" onClick=${() => show({ id: l.id })}>
                    <span class="slot-time"><b>${time(l.starts_at)}</b><small>${dateShort(l.starts_at)}</small></span>
                    <span class="slot-who"><b>${lessonName(s, l)}</b></span>
                  </button>
                  <button type="button" class="btn sm" onClick=${() => show({ id: l.id, mode: 'finish' })}><${Icon} name="check" /><span>${t('Отметить', 'Белгілеу')}</span></button>
                </li>
              `,
            )}
          </ul>
        </section>`
        }
        ${
          wishes.length > 0 &&
          html`<section aria-labelledby="wish-h">
          <h2 class="h3 sub" id="wish-h">${t('Просят перенести урок', 'Сабақты ауыстыруды сұрайды')}</h2>
          <ul class="list">
            ${wishes.map(
              (l) => html`
                <li class="card glass ask" key=${l.id} data-wish=${l.id}>
                  <button type="button" class="slot-main" onClick=${() => show({ id: l.id })}>
                    <span class="slot-who"><b>${lessonName(s, l)}</b><small>${t('Не сможет: ', 'Келе алмайды: ')}${dayName(l.starts_at)}, ${time(l.starts_at)}</small></span>
                  </button>
                  ${l.people.find((p) => p.wishes.length).away_note && html`<p class="hint">${l.people.find((p) => p.wishes.length).away_note}</p>`}
                  <${Wishes} s=${s} l=${l} />
                </li>
              `,
            )}
          </ul>
        </section>`
        }
        <section aria-labelledby="day-h">
          <h2 class="h3 sub" id="day-h">${t('Уроки сегодня', 'Бүгінгі сабақтар')}</h2>
          ${
            today.length
              ? html`<ul class="list">${today.map(row)}</ul>`
              : html`<${Empty} icon="calendar">${t('Сегодня уроков нет.', 'Бүгін сабақ жоқ.')}<//>`
          }
        </section>
        ${
          next.length > 0 &&
          html`<section aria-labelledby="next-h">
          <h2 class="h3 sub" id="next-h">${t('Дальше', 'Әрі қарай')}</h2>
          <ul class="card glass plain-list">
            ${next.map(
              (l) => html`
                <li key=${l.id}>
                  <button type="button" class="plain-row" onClick=${() => show({ id: l.id })}>
                    <span class="hint">${cap(dayName(l.starts_at))}, ${time(l.starts_at)}</span><b>${lessonName(s, l)}</b>
                    ${awayOf(s, l).length > 0 && html`<span class="tag missed">${t('не сможет', 'келе алмайды')}</span>`}
                  </button>
                </li>
              `,
            )}
          </ul>
        </section>`
        }
      </div>
      <div class="stack">
        <article class=${'card glass' + (waiting ? ' dark lesson' : '')}>
          <p class="eyebrow">${t('Проверка', 'Тексеру')}</p>
          ${
            waiting
              ? html`
                <h2>${waiting} ${plural(waiting, 'запись ждёт', 'записи ждут', 'записей ждут', 'жазба күтіп тұр')}</h2>
                <p>${[...new Set(s.queue.map((q) => byId(s.students, q.student_id)?.name))].join(', ')}</p>
                <div class="actions"><a class="btn sand" href=${'#/review/' + s.queue[0].id}><${Icon} name="play" /><span>${t('Слушать и разбирать', 'Тыңдап, талдау')}</span></a></div>
              `
              : html`<p class="done-line"><${Icon} name="check" />${t('Все записи разобраны.', 'Барлық жазба талданды.')}</p>`
          }
        </article>
        ${
          list.length > 0 &&
          html`<section class="card glass" aria-labelledby="att-h">
          <h2 class="h3" id="att-h">${t('Обратите внимание', 'Назар аударыңыз')}</h2>
          <ul class="attention">
            ${list.map(
              (x) => html`
                <li key=${x.id}>
                  <a href=${'#/students/' + x.id}><${Icon} name=${x.icon} /><span><b>${x.name}</b><small>${x.text}</small></span><${Icon} name="right" /></a>
                </li>
              `,
            )}
          </ul>
        </section>`
        }
        <${News} s=${s} />
      </div>
    </div>
    ${dialog && html`<${LessonDialog} key=${dialog.id + dialog.mode} id=${dialog.id} mode=${dialog.mode} onClose=${() => show(null)} />`}
  `;
};

/* ───── the week ───── */
const mondayOf = (ms) => {
  const start = startOf(dayOf(ms));
  return start - ((weekdayOf(ms) + 6) % 7) * DAY;
};

const Add = ({ s, day, onClose }) => {
  const people = [
    ...s.classes.filter((c) => c.kind === 'group').map((c) => [c.id, c.title]),
    ...active(s)
      .filter((x) => byId(s.classes, x.class_id)?.kind === 'solo')
      .map((x) => [x.class_id, x.name]),
  ];
  const form = useForm({ class_id: people[0]?.[0] ?? '', day, time: '15:00' }, async (v, fail) => {
    if (!v.day || !v.time) return form.setError({ text: t('Выберите день и время.', 'Күн мен уақытты таңдаңыз.') });
    const ok = await change(
      'POST',
      '/lessons',
      { class_id: v.class_id, starts_at: atTime(v.day, v.time) },
      { onError: fail, done: t('Урок добавлен.', 'Сабақ қосылды.') },
    );
    if (ok) onClose();
  });
  return html`
    <${Dialog} title=${t('Добавить урок', 'Сабақ қосу')} onClose=${onClose}>
      <form class="form" onSubmit=${form.submit} novalidate>
        <${Select} form=${form} name="class_id" label=${t('С кем', 'Кіммен')} options=${people} />
        <${When} form=${form} s=${s} />
        <p class="hint">${t('Это разовый урок. Постоянное время меняется на странице ученицы или группы.', 'Бұл бір реттік сабақ. Тұрақты уақыт шәкірттің немесе топтың бетінде өзгереді.')}</p>
        <div class="actions end"><${Submit} form=${form}>${t('Добавить', 'Қосу')}<//></div>
      </form>
    <//>
  `;
};

/** Days without lessons: everything between two dates is cancelled at once, and the students read about it. */
const Breaks = ({ s, onClose }) => {
  const words = (first, last) => {
    if (!first || !last) return '';
    const [from, to] = [first, last].map((d) => dateShort(startOf(d)));
    if (first === last) return t(`${from} выходной, урока не будет.`, `${from} демалыс, сабақ болмайды.`);
    return t(
      `С ${from} по ${to} каникулы, уроков не будет. Читайте дома понемногу каждый день.`,
      `${from} - ${to} аралығында демалыс, сабақ болмайды. Үйде күн сайын аздап оқыңыз.`,
    );
  };
  /* a week from tomorrow, or from the end of the last break */
  const start = Math.max(clock(), ...s.breaks.map((b) => startOf(b.last))) + DAY;
  const first = dayOf(start);
  const last = dayOf(start + 6 * DAY);
  const form = useForm({ first, last, text: words(first, last) }, async (v, fail) => {
    const out = await change('POST', '/breaks', v, { onError: fail });
    if (!out) return;
    toast(
      t('Каникулы объявлены.', 'Демалыс жарияланды.') +
        (out.cancelled ? t(` Отменено уроков: ${out.cancelled}`, ` Болмайтын сабақ саны: ${out.cancelled}`) : ''),
    );
    onClose();
  });
  /* the announcement follows the dates until she writes her own */
  const pick = (name) => (e) => {
    const v = { ...form.v, [name]: e.target.value };
    if (form.v.text === words(form.v.first, form.v.last)) form.set('text', words(v.first, v.last));
    form.set(name, e.target.value);
  };
  const { first: from, last: to } = form.v;
  const off = s.lessons.filter(
    (l) => l.status === 'planned' && l.starts_at > clock() && dayOf(l.starts_at) >= from && dayOf(l.starts_at) <= to,
  ).length;
  /* the lessons are made five weeks ahead: those of a later day are not there to be counted yet */
  const later = to > dayOf(clock() + 34 * DAY);
  const count = off
    ? t(`Отменится уроков: ${off}. С пакетов они не спишутся.`, `Болмайтын сабақ: ${off}. Олар пакеттен шегерілмейді.`)
    : later
      ? ''
      : t('В эти дни уроков нет.', 'Бұл күндері сабақ жоқ.');
  return html`
    <${Dialog} title=${t('Каникулы', 'Демалыс')} onClose=${onClose}>
      ${
        s.breaks.length > 0 &&
        html`<ul class="history">
        ${s.breaks.map(
          (b) => html`
            <li key=${b.id}>
              <span class="history-text strong"><${Icon} name="sun" />${daysText(b.first, b.last)}</span>
              <${Action}
                class="link"
                run=${async () => {
                  const out = await change('DELETE', '/breaks/' + b.id);
                  if (out)
                    toast(
                      t(`Каникул не будет. Вернулось уроков: ${out.returned}`, `Демалыс болмайды. Қайтарылған сабақ саны: ${out.returned}`),
                    );
                }}
                >${t('Отменить', 'Болдырмау')}<//
              >
            </li>
          `,
        )}
      </ul>`
      }
      <form class="form" onSubmit=${form.submit} novalidate>
        <div class="two">
          <${Input} form=${form} name="first" label=${t('Первый день', 'Бірінші күні')} type="date" min=${dayOf(clock())} onInput=${pick('first')} />
          <${Input} form=${form} name="last" label=${t('Последний день', 'Соңғы күні')} type="date" min=${from} onInput=${pick('last')} />
        </div>
        <p class="note">${count} ${later && t('Уроки, которые появятся в расписании позже, тоже будут отменены.', 'Кестеде кейін шығатын сабақтар да болмайды.')}</p>
        <${Area} form=${form} name="text" label=${t('Объявление ученицам', 'Шәкірттерге хабарландыру')} optional=${true} max=${1000} />
        <div class="actions end"><${Submit} form=${form}>${t('Объявить каникулы', 'Демалысты жариялау')}<//></div>
      </form>
    <//>
  `;
};

export const Schedule = () => {
  const s = useApp();
  const [week, setWeek] = useState(() => mondayOf(clock()));
  const [dialog, show] = useState(null); // lesson id, or { add: day }
  const days = Array.from({ length: 7 }, (_, i) => week + i * DAY);
  const first = mondayOf(clock());
  /* the schedule is made five weeks ahead; a single lesson may be later */
  const last = Math.max(first + 4 * 7 * DAY, mondayOf(s.lessons.at(-1)?.starts_at ?? 0));
  const shift = (n) => setWeek(week + n * 7 * DAY);
  const today = dayOf(clock());
  return html`
    <${Head} title=${t('Расписание', 'Кесте')}>
      <button type="button" class="btn glassy" disabled=${!active(s).length} onClick=${() => show({ breaks: true })}>
        <${Icon} name="sun" /><span>${t('Каникулы', 'Демалыс')}</span>
      </button>
      <button type="button" class="btn" disabled=${!active(s).length} onClick=${() => show({ add: days.some((d) => dayOf(d) === today) ? today : dayOf(week) })}>
        <${Icon} name="plus" /><span>${t('Урок', 'Сабақ')}</span>
      </button>
    <//>
    ${
      !active(s).length &&
      html`<${Empty} icon="people"><a class="link" href="#/students/new">${t('Сначала добавьте ученицу, и здесь появятся уроки', 'Алдымен шәкірт қосыңыз, сонда сабақтар осында шығады')}<${Icon} name="arrow" /></a><//>`
    }
    <div class="week-nav">
      <button type="button" class="round" aria-label=${t('Прошлая неделя', 'Өткен апта')} disabled=${week <= first - 8 * 7 * DAY} onClick=${() => shift(-1)}><${Icon} name="left" /></button>
      <b aria-live="polite">${dateShort(days[0])} - ${dateShort(days[6])}</b>
      <button type="button" class="round" aria-label=${t('Следующая неделя', 'Келесі апта')} disabled=${week >= last} onClick=${() => shift(1)}><${Icon} name="right" /></button>
      ${week !== first && html`<button type="button" class="link" onClick=${() => setWeek(first)}>${t('Эта неделя', 'Осы апта')}</button>`}
    </div>
    <div class="week card glass">
      ${days.map((d) => {
        const list = s.lessons.filter((l) => dayOf(l.starts_at) === dayOf(d));
        const isToday = dayOf(d) === today;
        return html`
          <section key=${d} class=${'day' + (isToday ? ' today' : '') + (list.length ? '' : ' free')} aria-label=${cap(dateFull(d))}>
            <h2><span>${weekdaysShort()[weekdayOf(d)]}</span><b>${Number(dayOf(d).slice(8))}</b></h2>
            <ul>
              ${list.map((l) => {
                const away = awayOf(s, l).length > 0;
                const forgotten = l.status === 'planned' && l.starts_at + LESSON < clock() && members(s, l).length > 0;
                return html`<li key=${l.id}>
                  <button type="button" class=${`event ${l.status}${away ? ' away' : ''}${forgotten ? ' forgotten' : ''}`} onClick=${() => show(l.id)}>
                    <b>${time(l.starts_at)}</b><span>${lessonName(s, l)}</span>
                    ${l.status === 'done' && html`<${Icon} name="check" />`}
                    ${
                      (away || forgotten || l.status === 'cancelled') &&
                      html`<small>${l.status === 'cancelled' ? (l.holiday ? t('каникулы', 'демалыс') : t('отменён', 'болмайды')) : away ? t('не сможет', 'келе алмайды') : t('отметьте', 'белгілеңіз')}</small>`
                    }
                  </button>
                </li>`;
              })}
            </ul>
          </section>
        `;
      })}
    </div>
    ${typeof dialog === 'string' && html`<${LessonDialog} key=${dialog} id=${dialog} onClose=${() => show(null)} />`}
    ${dialog?.breaks && html`<${Breaks} s=${s} onClose=${() => show(null)} />`}
    ${dialog?.add && html`<${Add} s=${s} day=${dialog.add} onClose=${() => show(null)} />`}
  `;
};
