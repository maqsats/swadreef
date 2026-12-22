/* The teacher's students and groups: who studies, when, how far she has come, what is paid, and her personal link. */
import {
  api,
  cap,
  change,
  clock,
  dateShort,
  dayName,
  dayOf,
  dueText,
  go,
  html,
  Icon,
  money,
  phoneText,
  plural,
  startOf,
  t,
  time,
  toast,
  useApp,
  useEffect,
  useState,
  whatsapp,
} from './lib.js';
import {
  Action,
  Area,
  Avatar,
  Check,
  Confirm,
  copy,
  Dialog,
  Empty,
  Head,
  Input,
  Meter,
  Out,
  Seg,
  Select,
  Slots,
  Submit,
  useForm,
} from './ui.js';
import { errorText, passportPercent, programs, slotsText, taskStatus } from './text.js';
import { LessonHistory, Passport, Recording } from './student.js';
import { NewTask, RemoveTask } from './tasks.js';
import { homeworkDue } from './lessons.js';
import { AtHome, ByHeartOf, CertificatesOf, Write } from './care.js';
import { ONLY_HERE } from './sign-in.js';

const byId = (list, id) => list.find((x) => x.id === id);
const linkOf = (token) => `${location.origin}${location.pathname}#/join/${token}`;

/* ───── the personal link ───── */
export const LinkDialog = ({ name, phone, token, reset = false, onClose }) => {
  const url = linkOf(token);
  const message = reset
    ? t(
        `Ассаляму алейкум, ${name}! По этой ссылке можно придумать новый пароль для кабинета Swadreef Academy: ${url}`,
        `Ассаламу алейкум, ${name}! Осы сілтеме арқылы Swadreef Academy кабинетіне жаңа құпиясөз қоюға болады: ${url}`,
      )
    : t(
        `Ассаляму алейкум, ${name}! Это ваш кабинет в Swadreef Academy: уроки, задания и разборы. Откройте ссылку и придумайте пароль: ${url}`,
        `Ассаламу алейкум, ${name}! Бұл сіздің Swadreef Academy кабинетіңіз: сабақтар, тапсырмалар және талдаулар. Сілтемені ашып, құпиясөз ойлап табыңыз: ${url}`,
      );
  return html`
    <${Dialog} title=${reset ? t('Ссылка для нового пароля', 'Жаңа құпиясөзге арналған сілтеме') : t(`Личная ссылка: ${name}`, `Жеке сілтеме: ${name}`)} onClose=${onClose}>
      <p>
        ${
          reset
            ? t(
                'Работает 3 дня и только один раз. Нынешний пароль действует, пока не создан новый.',
                'Сілтеме 3 күн және бір рет қана жұмыс істейді. Жаңасы қойылғанша қазіргі құпиясөз қолданыста.',
              )
            : t(
                'По ней открывается кабинет. Работает 14 дней и только один раз, поэтому отправьте её лично.',
                'Кабинет осы сілтемемен ашылады. Ол 14 күн және бір рет қана жұмыс істейді, сондықтан жеке жіберіңіз.',
              )
        }
      </p>
      ${DEMO && html`<p class="note">${ONLY_HERE()}</p>`}
      <div class="copy-row">
        <input class="input" type="text" readonly value=${url} aria-label=${t('Личная ссылка', 'Жеке сілтеме')} onFocus=${(e) => e.target.select()} data-link />
        <button type="button" class="round" aria-label=${t('Скопировать ссылку', 'Сілтемені көшіру')} onClick=${() => copy(url)}><${Icon} name="copy" /></button>
      </div>
      <div class="actions">
        ${DEMO && html`<${Out} class="btn" href=${url}><${Icon} name="user" /><span>${t('Открыть как ученица', 'Шәкірт ретінде ашу')}</span><//>`}
        <${Out} class=${'btn' + (DEMO ? ' glassy' : '')} href=${phone ? whatsapp(phone, message) : `https://wa.me/?text=${encodeURIComponent(message)}`} data-autofocus>
          <${Icon} name="whatsapp" /><span>${t('Отправить в WhatsApp', 'WhatsApp-қа жіберу')}</span>
        <//>
        <button type="button" class="btn glassy" onClick=${() => copy(message)}><${Icon} name="copy" /><span>${t('Скопировать с текстом', 'Мәтінмен көшіру')}</span></button>
      </div>
    <//>
  `;
};

/* ───── adding and changing a student ───── */
const usualRoom = (s) => s.classes.find((c) => c.meet_url)?.meet_url ?? '';

/** Says whose lesson overlaps a weekly time. except: the class whose time is being changed. */
const takenBy = (s, except) => {
  const minutes = (x) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3));
  const nameOf = (c) => (c.kind === 'group' ? c.title : s.students.find((x) => x.class_id === c.id && !x.archived)?.name);
  return ([day, at]) => {
    const c =
      at && s.classes.find((c) => c.id !== except && c.slots.some(([d, x]) => d === day && Math.abs(minutes(x) - minutes(at)) < 50));
    return (c && nameOf(c)) || '';
  };
};

/** Where she studies: alone with her own time, or in a group. `form` has solo, group_id, slots, meet_url. */
const Place = ({ form, groups, busy, onSolo = (solo) => form.set('solo', solo), changing = false }) => html`
  ${
    groups.length > 0 &&
    html`<div class="field">
    <span class="label">${t('Как занимается', 'Қалай оқиды')}</span>
    <${Seg}
      label=${t('Как занимается', 'Қалай оқиды')}
      value=${form.v.solo}
      onChange=${onSolo}
      options=${[
        [true, t('Индивидуально', 'Жеке')],
        [false, t('В группе', 'Топта')],
      ]}
    />
  </div>`
  }
  ${
    form.v.solo
      ? html`
        <${Slots}
          form=${form}
          busy=${busy}
          label=${t('Время уроков каждую неделю, Астана', 'Апталық сабақ уақыты, Астана')}
          hint=${
            changing
              ? t(
                  'Новое время начнёт действовать со следующего урока. Прошедшие уроки не изменятся.',
                  'Жаңа уақыт келесі сабақтан бастап жұмыс істейді. Өткен сабақтар өзгермейді.',
                )
              : t('Уроки сами появятся в расписании на месяц вперёд.', 'Сабақтар кестеде бір ай алдын ала өзі шығады.')
          }
        />
        <${Input} form=${form} name="meet_url" label=${t('Ссылка на урок', 'Сабақ сілтемесі')} optional=${true} type="url" inputmode="url" placeholder="https://meet.google.com/..." />
      `
      : html`<${Select} form=${form} name="group_id" label=${t('Группа', 'Топ')} options=${groups.map((g) => [g.id, `${g.title}${g.slots.length ? ', ' + slotsText(g.slots) : ''}`])} />`
  }
`;
const placeOf = (v) => (v.solo ? { slots: v.slots, meet_url: v.meet_url } : { group_id: v.group_id });

const PRICES = { solo: [8, 80000], group: [8, 25000] };

const NewStudent = ({ s, onClose }) => {
  const groups = s.classes.filter((c) => c.kind === 'group');
  const [made, setMade] = useState(null);
  const form = useForm(
    {
      name: '',
      phone: '',
      program: 'tajweed',
      note: '',
      solo: true,
      group_id: groups[0]?.id ?? '',
      slots: [],
      meet_url: usualRoom(s),
      paid: false,
      lessons: '8',
      amount: '80000',
      paid_on: dayOf(clock()),
    },
    async (v, fail) => {
      const body = { name: v.name, phone: v.phone, program: v.program, note: v.note, ...placeOf(v) };
      if (v.paid) body.package = { lessons: Number(v.lessons || NaN), amount: Number(v.amount || 0), paid_on: v.paid_on };
      const out = await change('POST', '/students', body, { onError: fail });
      if (out) setMade({ ...out, name: v.name.trim(), phone: v.phone });
    },
  );
  if (made)
    return html`<${LinkDialog} name=${made.name} phone=${byId(s.students, made.id)?.phone} token=${made.token} onClose=${() => go('students/' + made.id, { replace: true })} />`;
  const solo = (on) => {
    form.set('solo', on);
    /* the usual price goes along, a price she has typed stays */
    if (Object.values(PRICES).some(([, usual]) => String(usual) === form.v.amount))
      form.set('amount', String(PRICES[on ? 'solo' : 'group'][1]));
  };
  const program = (p) => {
    form.set('program', p);
    if (groups.length) solo(p !== 'group');
  };
  return html`
    <${Dialog} title=${t('Новая ученица', 'Жаңа шәкірт')} onClose=${onClose} wide=${true}>
      <form class="form" onSubmit=${form.submit} novalidate>
        <div class="two">
          <${Input} form=${form} name="name" label=${t('Имя', 'Есімі')} type="text" maxlength="80" autocomplete="off" />
          <${Input} form=${form} name="phone" label=${t('Телефон', 'Телефон')} optional=${true} type="tel" autocomplete="off" placeholder="+7 701 000 00 00" />
        </div>
        <${Select} form=${{ ...form, set: (_, v) => program(v) }} name="program" label=${t('Программа', 'Бағдарлама')} options=${Object.entries(programs())} />
        <${Place} form=${form} groups=${groups} busy=${takenBy(s)} onSolo=${solo} />
        <${Check} checked=${form.v.paid} onChange=${(on) => form.set('paid', on)}>${t('Уроки уже оплачены', 'Сабақтар төленген')}<//>
        ${form.v.paid && html`<${PackageFields} form=${form} />`}
        <${Area} form=${form} name="note" label=${t('Заметка для себя', 'Өзіме ескертпе')} optional=${true} hint=${t('Ученица её не видит.', 'Шәкірт оны көрмейді.')} rows=${2} maxlength="2000" />
        <div class="actions end"><${Submit} form=${form}>${t('Добавить и получить ссылку', 'Қосып, сілтеме алу')}<//></div>
      </form>
    <//>
  `;
};

const EditStudent = ({ s, x, note, onClose }) => {
  const groups = s.classes.filter((c) => c.kind === 'group');
  const c = byId(s.classes, x.class_id);
  const solo = c?.kind !== 'group';
  const [was] = useState({
    name: x.name,
    phone: phoneText(x.phone),
    program: x.program,
    note,
    solo,
    group_id: solo ? (groups[0]?.id ?? '') : c.id,
    slots: solo ? (c?.slots ?? []) : [],
    meet_url: solo ? (c?.meet_url ?? '') : usualRoom(s),
  });
  const form = useForm(was, async (v, fail) => {
    /* only what she has changed: another window may have changed the rest meanwhile */
    const moved = v.solo !== was.solo;
    const place = placeOf(v);
    const body = Object.fromEntries(
      Object.entries({ name: v.name, phone: v.phone, program: v.program, note: v.note, ...place }).filter(
        ([k, value]) => (moved && k in place) || JSON.stringify(value) !== JSON.stringify(was[k]),
      ),
    );
    if (moved && v.solo) body.group_id = null;
    if (!Object.keys(body).length) return onClose();
    const ok = await change('PATCH', '/students/' + x.id, body, { onError: fail, done: t('Сохранено.', 'Сақталды.') });
    if (ok) onClose();
  });
  return html`
    <${Dialog} title=${t('Данные ученицы', 'Шәкірт деректері')} onClose=${onClose} wide=${true}>
      <form class="form" onSubmit=${form.submit} novalidate>
        <div class="two">
          <${Input} form=${form} name="name" label=${t('Имя', 'Есімі')} type="text" maxlength="80" autocomplete="off" />
          <${Input}
            form=${form}
            name="phone"
            label=${t('Телефон', 'Телефон')}
            optional=${true}
            hint=${x.joined && form.v.phone !== was.phone && t('Входит она по-прежнему со старым телефоном или email.', 'Кабинетке ол бұрынғы телефонымен немесе email арқылы кіреді.')}
            type="tel"
            autocomplete="off"
          />
        </div>
        <${Select} form=${form} name="program" label=${t('Программа', 'Бағдарлама')} options=${Object.entries(programs())} />
        <${Place} form=${form} groups=${groups} busy=${takenBy(s, x.class_id)} changing=${true} />
        <${Area} form=${form} name="note" label=${t('Заметка для себя', 'Өзіме ескертпе')} optional=${true} hint=${t('Ученица её не видит.', 'Шәкірт оны көрмейді.')} maxlength="2000" />
        <div class="actions end"><${Submit} form=${form}>${t('Сохранить', 'Сақтау')}<//></div>
      </form>
    <//>
  `;
};

/* ───── packages of lessons ───── */
const PackageFields = ({ form }) => html`
  <div class="three">
    <${Input} form=${form} name="lessons" label=${t('Уроков', 'Сабақ саны')} type="number" inputmode="numeric" min="1" max="200" />
    <${Input} form=${form} name="amount" label=${t('Сумма, ₸', 'Сомасы, ₸')} type="number" inputmode="numeric" min="0" step="500" />
    <${Input} form=${form} name="paid_on" label=${t('Оплачено', 'Төленген күні')} type="date" />
  </div>
`;

const AddPackage = ({ x, solo, onClose }) => {
  const [lessons, amount] = PRICES[solo ? 'solo' : 'group'];
  const form = useForm({ lessons: String(lessons), amount: String(amount), paid_on: dayOf(clock()) }, async (v, fail) => {
    const ok = await change(
      'POST',
      `/students/${x.id}/packages`,
      { lessons: Number(v.lessons || NaN), amount: Number(v.amount || 0), paid_on: v.paid_on },
      { onError: fail, done: t('Оплата записана.', 'Төлем жазылды.') },
    );
    if (ok) onClose();
  });
  return html`
    <${Dialog} title=${t(`Оплата: ${x.name}`, `Төлем: ${x.name}`)} onClose=${onClose}>
      <form class="form" onSubmit=${form.submit} novalidate>
        <${PackageFields} form=${form} />
        <p class="hint">${t('Проведённые уроки и пропуски списываются отсюда сами.', 'Өткен сабақтар мен келмегендер осыдан өзі есептеледі.')}</p>
        <div class="actions end"><${Submit} form=${form}>${t('Записать', 'Жазу')}<//></div>
      </form>
    <//>
  `;
};

/* ───── one student ───── */
const StudentPage = ({ s, x }) => {
  const [detail, setDetail] = useState(null);
  const [failed, setFailed] = useState(null);
  /* a name, or an object such as { invite: token }. Never a key called "link": every string has a .link of its own */
  const [dialog, show] = useState(null);
  const close = () => show(null);
  /* asked again whenever the shared state changes, so both always agree */
  useEffect(() => {
    let live = true;
    api('GET', '/students/' + x.id).then(
      (d) => live && (setDetail(d), setFailed(null)),
      (err) => live && setFailed(err),
    );
    return () => (live = false);
  }, [x.id, s]);

  const c = byId(s.classes, x.class_id);
  const solo = c?.kind !== 'group';
  const next = s.lessons.find((l) => l.class_id === x.class_id && l.status === 'planned' && l.starts_at > clock());
  const invite = async (reset) => {
    const out = await change('POST', `/students/${x.id}/invite`);
    if (out) show({ invite: out.token, reset });
  };
  const { left, last, used } = x.balance;
  const waiting = s.queue.filter((q) => q.student_id === x.id);
  return html`
    <${Head} back=${['students', t('Все ученицы', 'Барлық шәкірт')]} title=${x.name} lead=${programs()[x.program]}>
      ${
        !x.archived &&
        html`
        <button type="button" class="btn" onClick=${() => show('task')}><${Icon} name="task" /><span>${t('Задать', 'Тапсырма беру')}</span></button>
        ${x.phone && html`<button type="button" class="btn glassy" onClick=${() => show('write')}><${Icon} name="whatsapp" /><span>WhatsApp</span></button>`}
        <button type="button" class="btn glassy" onClick=${() => show('edit')} disabled=${!detail}><${Icon} name="edit" /><span>${t('Изменить', 'Өзгерту')}</span></button>
      `
      }
    <//>
    ${
      x.archived &&
      html`<div class="card glass strip">
      <p>${t('Ученица в архиве: войти она не может, вся история сохранена.', 'Шәкірт мұрағатта: кіре алмайды, бүкіл тарихы сақталған.')}</p>
      <${Action} icon="repeat" run=${() => change('POST', `/students/${x.id}/restore`, undefined, { done: t('Ученица вернулась. Добавьте время уроков.', 'Шәкірт қайтты. Сабақ уақытын қосыңыз.') })}>
        ${t('Вернуть', 'Қайтару')}
      <//>
    </div>`
    }
    ${
      !x.archived &&
      !x.joined &&
      html`<div class="card glass strip">
      <p>
        ${
          x.invited
            ? t(
                'Она ещё не открыла приглашение. Ссылку видно только один раз, поэтому при необходимости создайте новую.',
                'Ол шақыруды әлі ашқан жоқ. Сілтеме бір рет қана көрінеді, қажет болса жаңасын жасаңыз.',
              )
            : t('Она ещё не вошла, а ссылка устарела. Отправьте новую.', 'Ол әлі кірген жоқ, сілтеме ескірген. Жаңасын жіберіңіз.')
        }
      </p>
      <${Action} icon="link" run=${() => invite(false)}>${t('Новая ссылка', 'Жаңа сілтеме')}<//>
    </div>`
    }
    ${
      waiting.length > 0 &&
      html`<a class="card glass strip tap" href=${'#/review/' + waiting[0].id}>
      <p><b>${t('Ждёт разбора', 'Талдауды күтуде')}</b>: ${waiting[0].title}</p>
      <span class="link">${t('Слушать', 'Тыңдау')}<${Icon} name="arrow" /></span>
    </a>`
    }
    <div class="cols">
      <div class="stack">
        <section class="card glass" aria-labelledby="pass-h">
          <div class="row"><h2 class="h3" id="pass-h">${t('Паспорт чтения', 'Оқу паспорты')}</h2><b class="big">${passportPercent(x.passport)}<small>%</small></b></div>
          <${Passport}
            passport=${x.passport}
            onChange=${x.archived ? null : (rule, level) => change('PUT', `/students/${x.id}/passport`, { rule, level })}
          />
        </section>
        <section aria-labelledby="hw-h">
          <h2 class="h3 sub" id="hw-h">${t('Задания и записи', 'Тапсырмалар мен жазбалар')}</h2>
          ${failed && html`<${Empty} icon="repeat">${errorText(failed)}<//>`}
          ${detail && !detail.assignments.length && html`<p class="hint">${t('Заданий ещё не было.', 'Әзірге тапсырма болмаған.')}</p>`}
          <div class="list">${detail?.assignments.map((a) => html`<${Given} key=${a.id} a=${a} onRemove=${() => show({ remove: a })} />`)}</div>
        </section>
        ${detail && html`<${ByHeartOf} x=${x} d=${detail} />`}
      </div>
      <div class="stack">
        <section class="card glass" aria-labelledby="when-h">
          <h2 class="h3" id="when-h">${t('Уроки', 'Сабақтар')}</h2>
          <dl class="facts">
            <div><dt>${solo ? t('Индивидуально', 'Жеке') : t('Группа', 'Топ')}</dt><dd>${solo ? slotsText(c?.slots ?? []) || t('время не назначено', 'уақыты белгіленбеген') : `${c.title}, ${slotsText(c.slots)}`}</dd></div>
            ${next && html`<div><dt>${t('Следующий', 'Келесі')}</dt><dd>${cap(dayName(next.starts_at))}, ${time(next.starts_at)}</dd></div>`}
            ${c?.meet_url && html`<div><dt>${t('Ссылка', 'Сілтеме')}</dt><dd><${Out} class="link" href=${c.meet_url}>${new URL(c.meet_url).hostname}<//></dd></div>`}
            ${x.phone && html`<div><dt>${t('Телефон', 'Телефон')}</dt><dd>${phoneText(x.phone)}</dd></div>`}
            ${detail && html`<div><dt>${t('В академии с', 'Академияға қосылған күні')}</dt><dd>${dateShort(startOf(detail.since))}</dd></div>`}
          </dl>
          ${detail && html`<details class="more"><summary>${t('Прошедшие уроки', 'Өткен сабақтар')}</summary><${LessonHistory} lessons=${detail.lessons} /></details>`}
        </section>
        <section class="card glass" aria-labelledby="pay-h">
          <div class="row">
            <h2 class="h3" id="pay-h">${t('Оплаченные уроки', 'Төленген сабақтар')}</h2>
            ${last > 0 && html`<b class=${'big' + (left <= 0 ? ' late' : '')}>${left}<small> / ${Math.max(last, left)}</small></b>`}
          </div>
          ${
            last > 0
              ? html`<${Meter} value=${(left / Math.max(last, left)) * 100} label=${t(`Осталось уроков: ${left}`, `Қалған сабақ: ${left}`)} />
                <p class="hint">
                  ${
                    left >= 0
                      ? t(`Осталось ${left}, проведено ${used}`, `Қалғаны ${left}, өткені ${used}`)
                      : t(
                          `Проведено на ${-left} ${plural(-left, 'урок', 'урока', 'уроков')} больше, чем оплачено`,
                          `Төленгеннен ${-left} сабақ артық өткізілді`,
                        )
                  }
                </p>`
              : html`<p class=${'hint' + (used ? ' late' : '')}>
                ${
                  used
                    ? t(`Проведено уроков: ${used}, а оплата не записана.`, `${used} сабақ өтті, ал төлем жазылмаған.`)
                    : t('Оплат ещё не записано.', 'Төлем әлі жазылмаған.')
                }
              </p>`
          }
          ${
            detail?.packages.length > 0 &&
            html`<ul class="history">
            ${detail.packages.map(
              (p) => html`
                <li key=${p.id}>
                  <span class="history-date">${dateShort(startOf(p.paid_on))}</span>
                  <span class="history-text">${p.lessons} ${plural(p.lessons, 'урок', 'урока', 'уроков', 'сабақ')}${p.amount ? ', ' + money(p.amount) : ''}</span>
                  <button type="button" class="round small" aria-label=${t(`Удалить оплату от ${dateShort(startOf(p.paid_on))}`, `${dateShort(startOf(p.paid_on))} төлемін жою`)} onClick=${() => show({ unpay: p })}><${Icon} name="trash" /></button>
                </li>
              `,
            )}
          </ul>`
          }
          ${!x.archived && html`<button type="button" class="link" onClick=${() => show('pay')}><${Icon} name="plus" /><span>${t('Записать оплату', 'Төлем жазу')}</span></button>`}
        </section>
        ${detail && html`<${AtHome} d=${detail} />`}
        ${detail && html`<${CertificatesOf} x=${x} d=${detail} />`}
        ${
          detail?.note &&
          html`<section class="card glass" aria-labelledby="note-h">
          <h2 class="h3" id="note-h">${t('Заметка для себя', 'Өзіме ескертпе')}</h2>
          <p class="pre">${detail.note}</p>
        </section>`
        }
        ${
          !x.archived &&
          html`<div class="quiet">
          ${x.joined && html`<button type="button" class="link" onClick=${() => show('reset')}><${Icon} name="link" /><span>${t('Забыла пароль', 'Құпиясөзін ұмытты')}</span></button>`}
          <button type="button" class="link" onClick=${() => show('archive')}><${Icon} name="archive" /><span>${t('Перенести в архив', 'Мұрағатқа ауыстыру')}</span></button>
        </div>`
        }
      </div>
    </div>
    ${dialog === 'task' && html`<${NewTask} students=${[x.id]} due=${homeworkDue(s, x.class_id)} onClose=${close} />`}
    ${dialog === 'write' && html`<${Write} s=${s} x=${x} onClose=${close} />`}
    ${dialog === 'edit' && html`<${EditStudent} s=${s} x=${x} note=${detail?.note ?? ''} onClose=${close} />`}
    ${dialog === 'pay' && html`<${AddPackage} x=${x} solo=${solo} onClose=${close} />`}
    ${
      dialog === 'reset' &&
      html`<${Dialog} title=${t('Новая ссылка для входа', 'Кіруге арналған жаңа сілтеме')} onClose=${close}>
      <p>${t(`${x.name} получит личную ссылку и придумает новый пароль. Уроки и записи останутся на месте.`, `${x.name} жеке сілтеме алып, жаңа құпиясөз ойлап табады. Сабақтар мен жазбалар орнында қалады.`)}</p>
      <div class="actions end"><${Action} icon="link" run=${() => invite(true)}>${t('Создать ссылку', 'Сілтеме жасау')}<//></div>
    <//>`
    }
    ${
      dialog === 'archive' &&
      html`<${Confirm}
      title=${t('Перенести в архив?', 'Мұрағатқа ауыстыру керек пе?')}
      text=${t(`${x.name} больше не сможет войти, её будущие уроки исчезнут из расписания. История сохранится, ученицу можно вернуть.`, `${x.name} енді кіре алмайды, алдағы сабақтары кестеден алынады. Тарихы сақталады, шәкіртті қайтаруға болады.`)}
      yes=${t('В архив', 'Мұрағатқа')}
      run=${() => change('POST', `/students/${x.id}/archive`, undefined, { done: t('Ученица в архиве.', 'Шәкірт мұрағатта.') })}
      onClose=${close}
    />`
    }
    ${dialog?.invite && html`<${LinkDialog} name=${x.name} phone=${x.phone} token=${dialog.invite} reset=${dialog.reset} onClose=${close} />`}
    ${dialog?.remove && html`<${RemoveTask} a=${dialog.remove} name=${x.name} onClose=${close} />`}
    ${
      dialog?.unpay &&
      html`<${Confirm}
      title=${t('Удалить оплату?', 'Төлемді жою керек пе?')}
      text=${t(`Из остатка уйдёт столько уроков: ${dialog.unpay.lessons} (оплата ${dateShort(startOf(dialog.unpay.paid_on))}).`, `${dialog.unpay.lessons} сабақ (төлем күні: ${dateShort(startOf(dialog.unpay.paid_on))}) қалдықтан алынады.`)}
      yes=${t('Удалить', 'Жою')}
      run=${() => change('DELETE', `/packages/${dialog.unpay.id}`, undefined, { done: t('Оплата удалена.', 'Төлем жойылды.') })}
      onClose=${close}
    />`
    }
  `;
};

/** A task given to her, folded; inside are the steps she has done and every recording with its review. */
const Given = ({ a, onRemove }) => html`
  <details class="card glass given" data-given=${a.id}>
    <summary>
      <span class="task-text"
        ><b>${a.title}</b><small>${a.status === 'done' ? dateShort(a.created_at) : dueText(a.due)}${a.recordings.length ? ` · ${a.recordings.length} ${plural(a.recordings.length, 'запись', 'записи', 'записей', 'жазба')}` : ''}</small></span
      >
      <span class=${'badge ' + a.status}>${taskStatus()[a.status]}</span>
      <${Icon} name="right" />
    </summary>
    <div class="given-body">
      ${a.steps.length > 0 && html`<ul class="steps">${a.steps.map((x, i) => html`<li key=${i} class=${a.ticks.includes(i) ? 'on' : ''}><${Icon} name="check" /><span>${x}</span></li>`)}</ul>`}
      ${a.recordings.map((r, i) => html`<${Recording} key=${r.id} r=${r} n=${a.recordings.length - i} of=${a.recordings.length} teacher=${true} />`)}
      <button type="button" class="link" onClick=${onRemove}><${Icon} name="trash" /><span>${t('Убрать задание', 'Тапсырманы алып тастау')}</span></button>
    </div>
  </details>
`;

/* ───── groups ───── */
const EditGroup = ({ s, g, onClose }) => {
  const form = useForm({ title: g?.title ?? '', slots: g?.slots ?? [], meet_url: g ? g.meet_url : usualRoom(s) }, async (v, fail) => {
    const ok = await (g
      ? change('PATCH', '/groups/' + g.id, v, { onError: fail, done: t('Сохранено.', 'Сақталды.') })
      : change('POST', '/groups', v, {
          onError: fail,
          done: t('Группа создана. Теперь добавьте в неё учениц.', 'Топ құрылды. Енді оған шәкірттер қосыңыз.'),
        }));
    if (ok) onClose();
  });
  return html`
    <${Dialog} title=${g ? t('Изменить группу', 'Топты өзгерту') : t('Новая группа', 'Жаңа топ')} onClose=${onClose}>
      <form class="form" onSubmit=${form.submit} novalidate>
        <${Input} form=${form} name="title" label=${t('Название', 'Атауы')} type="text" maxlength="80" placeholder=${t('Например: вечерняя группа', 'Мысалы: кешкі топ')} />
        <${Slots} form=${form} busy=${takenBy(s, g?.id)} label=${t('Время уроков каждую неделю, Астана', 'Апталық сабақ уақыты, Астана')} hint=${t('Уроки сами появятся в расписании.', 'Сабақтар кестеде өзі шығады.')} />
        <${Input} form=${form} name="meet_url" label=${t('Ссылка на урок', 'Сабақ сілтемесі')} optional=${true} type="url" inputmode="url" placeholder="https://meet.google.com/..." />
        <div class="actions end"><${Submit} form=${form}>${g ? t('Сохранить', 'Сақтау') : t('Создать', 'Құру')}<//></div>
      </form>
    <//>
  `;
};

const Groups = ({ s }) => {
  const [dialog, show] = useState(null);
  const groups = s.classes.filter((c) => c.kind === 'group');
  return html`
    ${
      groups.length > 0
        ? html`<div class="list">
          ${groups.map((g) => {
            const people = s.students.filter((x) => x.class_id === g.id && !x.archived);
            return html`
              <article class="card glass" key=${g.id} data-group=${g.id}>
                <div class="row">
                  <h2 class="h3">${g.title}</h2>
                  <span class="row-tools">
                    <button type="button" class="round small" aria-label=${t(`Изменить: ${g.title}`, `Өзгерту: ${g.title}`)} onClick=${() => show({ edit: g })}><${Icon} name="edit" /></button>
                    ${!people.length && html`<button type="button" class="round small" aria-label=${t(`Удалить: ${g.title}`, `Жою: ${g.title}`)} onClick=${() => show({ remove: g })}><${Icon} name="trash" /></button>`}
                  </span>
                </div>
                <p class="hint">${slotsText(g.slots) || t('Время не назначено', 'Уақыты белгіленбеген')}</p>
                ${
                  people.length
                    ? html`<ul class="people-row">${people.map((x) => html`<li key=${x.id}><a href=${'#/students/' + x.id}><${Avatar} name=${x.name} />${x.name}</a></li>`)}</ul>`
                    : html`<p class="hint">${t('В группе пока никого. Добавьте ученицу или переведите её сюда со страницы ученицы.', 'Топта әзірге ешкім жоқ. Шәкірт қосыңыз немесе оның бетінен осында ауыстырыңыз.')}</p>`
                }
              </article>
            `;
          })}
        </div>`
        : html`<${Empty} icon="people">${t('Групп пока нет.', 'Әзірге топ жоқ.')}<//>`
    }
    <button type="button" class="btn glassy self" onClick=${() => show('new')}><${Icon} name="plus" /><span>${t('Новая группа', 'Жаңа топ')}</span></button>
    ${(dialog === 'new' || dialog?.edit) && html`<${EditGroup} s=${s} g=${dialog.edit} onClose=${() => show(null)} />`}
    ${
      dialog?.remove &&
      html`<${Confirm}
      title=${t('Удалить группу?', 'Топты жою керек пе?')}
      text=${t(`«${dialog.remove.title}» и её будущие уроки исчезнут из расписания.`, `«${dialog.remove.title}» және алдағы сабақтары кестеден алынады.`)}
      yes=${t('Удалить', 'Жою')}
      run=${() => change('DELETE', '/groups/' + dialog.remove.id, undefined, { done: t('Группа удалена.', 'Топ жойылды.') })}
      onClose=${() => show(null)}
    />`
    }
  `;
};

/* ───── the list ───── */
const StudentRow = ({ s, x }) => {
  const c = byId(s.classes, x.class_id);
  const { left, last } = x.balance;
  return html`
    <a class="card glass person tap" href=${'#/students/' + x.id} data-student=${x.id}>
      <${Avatar} name=${x.name} />
      <span class="task-text">
        <b>${x.name}</b>
        <small>${programs()[x.program]}</small>
        <small>${c?.kind === 'group' ? c.title : slotsText(c?.slots ?? []) || (x.archived ? '' : t('время не назначено', 'уақыты белгіленбеген'))}</small>
      </span>
      <span class="person-side">
        ${!x.archived && !x.joined && html`<span class="tag wait">${t('Не вошла', 'Кірмеген')}</span>`}
        ${!last && x.balance.used > 0 && html`<span class="tag missed">${t('нет оплаты', 'төлем жоқ')}</span>`}
        ${last > 0 && html`<span class=${'tag' + (left <= 1 ? ' missed' : ' off')}>${left > 0 ? `${left} ${plural(left, 'урок', 'урока', 'уроков', 'сабақ')}` : t('пакет закончился', 'пакет бітті')}</span>`}
      </span>
      <${Icon} name="right" />
    </a>
  `;
};

export const Students = ({ id }) => {
  const s = useApp();
  const [find, setFind] = useState('');
  const one = byId(s.students, id);
  useEffect(() => {
    if (id && !one && !['new', 'groups', 'archive'].includes(id)) {
      toast(t('Такой ученицы нет.', 'Мұндай шәкірт жоқ.'), { bad: true });
      go('students', { replace: true });
    }
  }, [id, one]);
  const tab = id === 'groups' || id === 'archive' ? id : 'all';
  useEffect(() => setFind(''), [tab]);
  if (one) return html`<${StudentPage} key=${one.id} s=${s} x=${one} />`;

  const here = s.students.filter((x) => x.archived === (tab === 'archive'));
  const needle = find.trim().toLowerCase();
  const digits = needle.replace(/\D/g, '').replace(/^8(?=\d{3})/, '7'); // 8 701 ... is written as +7 701 ...
  const list = here.filter((x) => !needle || x.name.toLowerCase().includes(needle) || (digits && x.phone.includes(digits)));
  const archived = s.students.filter((x) => x.archived).length;
  return html`
    <${Head} title=${t('Ученицы', 'Шәкірттер')}>
      <a class="btn glassy phone-only" href="#/report"><${Icon} name="chart" /><span>${t('Отчёт', 'Есеп')}</span></a>
      <a class="btn" href="#/students/new"><${Icon} name="plus" /><span>${t('Добавить', 'Қосу')}</span></a>
    <//>
    <${Seg}
      label=${t('Что показать', 'Нені көрсету')}
      value=${tab}
      onChange=${(v) => go(v === 'all' ? 'students' : 'students/' + v)}
      options=${[
        ['all', t('Все', 'Барлығы')],
        ['groups', t('Группы', 'Топтар')],
        ...(archived || tab === 'archive' ? [['archive', t('Архив', 'Мұрағат')]] : []),
      ]}
    />
    ${
      tab === 'groups'
        ? html`<${Groups} s=${s} />`
        : html`
          ${
            (here.length > 7 || find) &&
            html`<div class="find">
            <${Icon} name="search" />
            <input class="input" type="search" value=${find} aria-label=${t('Найти ученицу', 'Шәкіртті табу')} placeholder=${t('Имя или телефон', 'Есімі немесе телефоны')} onInput=${(e) => setFind(e.target.value)} />
          </div>`
          }
          ${
            list.length
              ? html`<div class="people">${list.map((x) => html`<${StudentRow} key=${x.id} s=${s} x=${x} />`)}</div>`
              : html`<${Empty} icon="people">
                ${
                  needle
                    ? t('Никого не нашли.', 'Ешкім табылмады.')
                    : tab === 'archive'
                      ? t('В архиве никого.', 'Мұрағатта ешкім жоқ.')
                      : t(
                          'Учениц пока нет. Добавьте первую: она получит личную ссылку.',
                          'Әзірге шәкірт жоқ. Алғашқысын қосыңыз: ол жеке сілтеме алады.',
                        )
                }
              <//>`
          }
        `
    }
    ${id === 'new' && html`<${NewStudent} s=${s} onClose=${() => go('students', { replace: true })} />`}
  `;
};
