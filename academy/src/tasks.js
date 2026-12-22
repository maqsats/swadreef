/* The teacher's homework: giving a task, seeing who has not done it, and reviewing recordings one after another. */
import {
  change,
  clock,
  current,
  dateShort,
  DAY,
  dayOf,
  dueText,
  duration,
  go,
  html,
  Icon,
  t,
  time,
  toast,
  useApp,
  useBusy,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from './lib.js';
import { api, upload } from './api.js';
import { Moments, Player, RecordingNow, useRecorder } from './audio.js';
import { Check, Confirm, Dialog, Empty, Head, Input, lengthText, People, Seg, Submit, useForm } from './ui.js';
import { errorText, marks, taskStatus } from './text.js';
import { groupBy } from '../core/lib.js';

const active = (s) => s.students.filter((x) => !x.archived);
const nameOf = (s, id) => s.students.find((x) => x.id === id)?.name ?? '';

/* ───── a new task ───── */
export const NewTask = ({ students = [], due, onClose }) => {
  const s = useApp();
  const form = useForm(
    { title: '', steps: '', audio: true, due: due ?? dayOf(clock() + 3 * DAY), student_ids: students, material_ids: [] },
    async (v, fail) => {
      if (!v.student_ids.length)
        return form.setError({ field: 'student_ids', text: t('Выберите, кому задать.', 'Кімге беретініңізді таңдаңыз.') });
      if (!v.title.trim()) return form.setError({ field: 'title', text: t('Напишите, что нужно сделать.', 'Не істеу керегін жазыңыз.') });
      const steps = v.steps
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean);
      const ok = await change(
        'POST',
        '/homework',
        { ...v, steps },
        { onError: fail, done: t('Задание отправлено.', 'Тапсырма жіберілді.') },
      );
      if (ok) onClose();
    },
  );
  const again = (id) => {
    const h = s.recent.find((x) => x.id === id);
    if (!h) return;
    form.set('title', h.title);
    form.set('steps', h.steps.join('\n'));
    form.set('audio', h.audio);
    form.set(
      'material_ids',
      h.material_ids.filter((m) => s.materials.some((x) => x.id === m)),
    );
  };
  const groups = s.classes.filter((c) => c.kind === 'group' && active(s).some((x) => x.class_id === c.id));
  const inGroup = (c) =>
    active(s)
      .filter((x) => x.class_id === c.id)
      .map((x) => x.id);
  return html`
    <${Dialog} title=${t('Новое задание', 'Жаңа тапсырма')} onClose=${onClose} wide=${true}>
      <form class="form" onSubmit=${form.submit} novalidate>
        ${
          s.recent.length > 0 &&
          html`<div class="field">
          <label for="again">${t('Взять из прошлых', 'Бұрынғылардан алу')}</label>
          <select class="input" id="again" onChange=${(e) => again(e.target.value)}>
            <option value="">${t('Написать новое', 'Жаңасын жазу')}</option>
            ${s.recent.map((h) => html`<option key=${h.id} value=${h.id}>${h.title}</option>`)}
          </select>
        </div>`
        }
        <${Input} form=${form} name="title" label=${t('Что сделать', 'Не істеу керек')} type="text" maxlength="200" placeholder=${t('Например: сура «Аль-Фатиха», аяты 1-4', 'Мысалы: «Фатиха» сүресі, 1-4 аяттар')} data-autofocus />
        <div class="field" data-field="steps">
          <label for="f-steps">${t('Шаги, каждый с новой строки', 'Қадамдар, әрқайсысы жаңа жолдан')} <small>${t('необязательно', 'міндетті емес')}</small></label>
          <textarea
            class="input"
            id="f-steps"
            rows="3"
            value=${form.v.steps}
            placeholder=${t('Послушать образец три раза\nПрочитать вслух пять раз', 'Үлгіні үш рет тыңдау\nБес рет дауыстап оқу')}
            onInput=${(e) => form.set('steps', e.target.value)}
          ></textarea>
          ${form.error?.field === 'steps' && html`<p class="error" role="alert">${form.error.text}</p>`}
        </div>
        <${Check} checked=${form.v.audio} onChange=${(on) => form.set('audio', on)}>${t('Нужна запись чтения', 'Оқу жазбасы керек')}<//>
        <${People}
          label=${t('Кому', 'Кімге')}
          people=${active(s)}
          value=${form.v.student_ids}
          onChange=${(v) => form.set('student_ids', v)}
          error=${form.error?.field === 'student_ids' && form.error.text}
        />
        ${
          groups.length > 0 &&
          html`<div class="quick">
          ${groups.map(
            (c) =>
              html`<button key=${c.id} type="button" class="link" onClick=${() => form.set('student_ids', [...new Set([...form.v.student_ids, ...inGroup(c)])])}>
                <${Icon} name="people" /><span>${c.title}</span>
              </button>`,
          )}
        </div>`
        }
        <${Input} form=${form} name="due" label=${t('Срок', 'Мерзімі')} type="date" min=${dayOf(clock())} />
        ${
          s.materials.length > 0 &&
          html`<fieldset class="field">
          <legend>${t('Прикрепить материалы', 'Материалдарды тіркеу')}</legend>
          <div class="checks">
            ${s.materials.map(
              (m) => html`
                <${Check}
                  key=${m.id}
                  checked=${form.v.material_ids.includes(m.id)}
                  onChange=${(on) => form.set('material_ids', on ? [...form.v.material_ids, m.id] : form.v.material_ids.filter((x) => x !== m.id))}
                  >${m.title}<//
                >
              `,
            )}
          </div>
        </fieldset>`
        }
        <div class="actions end"><${Submit} form=${form}>${t('Задать', 'Беру')}<//></div>
      </form>
    <//>
  `;
};

/* ───── all tasks ───── */
export const Tasks = ({ id: tab = 'check' }) => {
  const s = useApp();
  const [dialog, show] = useState(null); // 'new', { due: a }, { remove: a }
  const open = s.open.filter((a) => a.status !== 'sent');
  const byTask = [...groupBy(open, (a) => a.homework_id + a.due).values()];
  const today = dayOf(clock());
  return html`
    <${Head} title=${t('Задания', 'Тапсырмалар')}>
      <button type="button" class="btn" disabled=${!active(s).length} onClick=${() => show('new')}><${Icon} name="plus" /><span>${t('Задать', 'Тапсырма беру')}</span></button>
    <//>
    <${Seg}
      label=${t('Что показать', 'Нені көрсету')}
      value=${tab}
      onChange=${(v) => go('tasks/' + v)}
      options=${[
        ['check', t('Проверить', 'Тексеру'), s.queue.length],
        ['open', t('Делают сейчас', 'Қазір орындауда'), open.length],
      ]}
    />
    ${
      tab === 'check' &&
      (s.queue.length
        ? html`<ul class="list">
          ${s.queue.map(
            (q) => html`
              <li key=${q.id}>
                <a class="card glass task-row tap" href=${'#/review/' + q.id} data-review=${q.id}>
                  <span class="avatar" aria-hidden="true">${nameOf(s, q.student_id)[0]}</span>
                  <span class="task-text"
                    ><b>${nameOf(s, q.student_id)}</b><small>${q.title}</small
                    ><small>${dateShort(q.created_at)}, ${time(q.created_at)}${q.attempt > 1 ? ' · ' + t(`${q.attempt}-я запись`, `${q.attempt}-жазба`) : ''}${q.draft ? ' · ' + t('есть черновик', 'нобайы бар') : ''}</small></span
                  >
                  <${Icon} name="right" />
                </a>
              </li>
            `,
          )}
        </ul>`
        : html`<${Empty}>${t('Все записи разобраны.', 'Барлық жазба талданды.')}<//>`)
    }
    ${
      tab === 'open' &&
      (byTask.length
        ? html`<div class="list">
          ${byTask.map(
            (list) => html`
              <article class="card glass" key=${list[0].id}>
                <div class="row"><h2 class="h3">${list[0].title}</h2><span class=${'hint' + (list[0].due < today ? ' late' : '')}>${dueText(list[0].due)}</span></div>
                <ul class="history">
                  ${list.map(
                    (a) => html`
                      <li key=${a.id}>
                        <a class="history-text strong" href=${'#/students/' + a.student_id}>${nameOf(s, a.student_id)}</a>
                        ${a.status === 'redo' && html`<span class="badge redo">${taskStatus().redo}</span>`}
                        <button type="button" class="round small" aria-label=${t(`Изменить срок: ${nameOf(s, a.student_id)}`, `Мерзімді өзгерту: ${nameOf(s, a.student_id)}`)} onClick=${() => show({ due: a })}><${Icon} name="calendar" /></button>
                        <button type="button" class="round small" aria-label=${t(`Убрать задание: ${nameOf(s, a.student_id)}`, `Тапсырманы алып тастау: ${nameOf(s, a.student_id)}`)} onClick=${() => show({ remove: a })}><${Icon} name="trash" /></button>
                      </li>
                    `,
                  )}
                </ul>
              </article>
            `,
          )}
        </div>`
        : html`<${Empty} icon="task">
          ${
            active(s).length
              ? t(
                  'Сейчас никто ничего не делает. Можно задать новое задание.',
                  'Қазір ешкім тапсырма орындап жатқан жоқ. Жаңасын беруге болады.',
                )
              : html`<a class="link" href="#/students/new">${t('Сначала добавьте ученицу', 'Алдымен шәкірт қосыңыз')}<${Icon} name="arrow" /></a>`
          }
        <//>`)
    }
    ${dialog === 'new' && html`<${NewTask} onClose=${() => show(null)} />`}
    ${dialog?.due && html`<${Due} a=${dialog.due} onClose=${() => show(null)} />`}
    ${dialog?.remove && html`<${RemoveTask} a=${dialog.remove} name=${nameOf(s, dialog.remove.student_id)} onClose=${() => show(null)} />`}
  `;
};

const Due = ({ a, onClose }) => {
  const form = useForm({ due: a.due }, async (v, fail) => {
    const ok = await change('PATCH', `/assignments/${a.id}`, v, { onError: fail, done: t('Срок изменён.', 'Мерзім өзгерді.') });
    if (ok) onClose();
  });
  return html`
    <${Dialog} title=${t('Новый срок', 'Жаңа мерзім')} onClose=${onClose}>
      <form class="form" onSubmit=${form.submit} novalidate>
        <p>${a.title}</p>
        <${Input} form=${form} name="due" label=${t('Срок', 'Мерзімі')} type="date" />
        <div class="actions end"><${Submit} form=${form}>${t('Сохранить', 'Сақтау')}<//></div>
      </form>
    <//>
  `;
};

export const RemoveTask = ({ a, name, onClose, onDone = () => {} }) => html`
  <${Confirm}
    title=${t('Убрать задание?', 'Тапсырманы алып тастау керек пе?')}
    text=${t(`«${a.title}» исчезнет у ученицы ${name} вместе с её записями и разборами.`, `«${a.title}» ${name} шәкіртінен жазбаларымен және талдауларымен бірге жойылады.`)}
    yes=${t('Убрать', 'Алып тастау')}
    run=${async () => {
      const ok = await change('DELETE', `/assignments/${a.id}`, undefined, { done: t('Задание убрано.', 'Тапсырма алынды.') });
      if (ok) onDone();
      return ok;
    }}
    onClose=${onClose}
  />
`;

/* ───── review ───── */
const praise = () =>
  t(
    ['МашаАллах, очень хорошо!', 'Чтение стало увереннее.', 'Читайте медленнее, не спешите.', 'Послушайте образец ещё раз.'],
    ['МашаАллаһ, өте жақсы!', 'Оқуыңыз сенімдірек болды.', 'Баяуырақ оқыңыз, асықпаңыз.', 'Үлгіні тағы бір тыңдаңыз.'],
  );

/* The moment she is listening to: what is wrong here, in one press or a few words. moment: null or { at, text } */
const AddMoment = ({ control, moment, onChange, onAdd }) => {
  const input = useRef();
  const at = moment?.at ?? null;
  const text = moment?.text ?? '';
  useEffect(() => {
    if (at !== null && matchMedia('(hover: hover)').matches) input.current?.focus();
  }, [at]);
  if (at === null)
    return html`<button
      type="button"
      class="btn glassy wide"
      onClick=${() => {
        control.current?.pause();
        onChange({ at: Math.max(0, Math.floor(control.current?.time() ?? 0)), text: '' });
      }}
    >
      <${Icon} name="flag" /><span>${t('Отметить этот момент', 'Осы сәтті белгілеу')}</span>
    </button>`;
  const add = (mark) => {
    if (!mark && !text.trim()) return input.current?.focus();
    onAdd({ at, mark, text: text.trim() });
  };
  return html`
    <div class="add-moment" role="group" aria-label=${t('Новая отметка', 'Жаңа белгі')}>
      <div class="row">
        <b class="stamp"><${Icon} name="flag" />${duration(at)}</b>
        <button type="button" class="link" onClick=${() => onChange(null)}>${t('Отмена', 'Болдырмау')}</button>
      </div>
      <input
        ref=${input}
        class="input"
        type="text"
        maxlength="300"
        value=${text}
        aria-label=${t('Что сказать об этом месте', 'Осы жер туралы не айту керек')}
        placeholder=${t('Что здесь? Можно просто выбрать ниже', 'Мұнда не? Төменнен таңдауға да болады')}
        onInput=${(e) => onChange({ at, text: e.target.value })}
        onKeyDown=${(e) => e.key === 'Enter' && (e.preventDefault(), add(null))}
      />
      <div class="pills">
        ${Object.entries(marks()).map(([k, m]) => html`<button key=${k} type="button" class="pill-btn" onClick=${() => add(k)}>${m.name}</button>`)}
        <button type="button" class="pill-btn strong" disabled=${!text.trim()} onClick=${() => add(null)}>${t('Добавить', 'Қосу')}</button>
      </div>
    </div>
  `;
};

const drafts = () => ({
  saving: t('Сохраняем черновик…', 'Нобайды сақтап жатырмыз…'),
  kept: t('Черновик сохранён', 'Нобай сақталды'),
  failed: t('Нет связи. Черновик сохранится, когда она появится.', 'Байланыс жоқ. Нобай ол пайда болғанда сақталады.'),
});
const waits = () => ({
  recording: t('Сначала закончите голосовой ответ.', 'Алдымен дауыстық жауапты аяқтаңыз.'),
  sending: t('Загружаем голосовой ответ…', 'Дауыстық жауапты жүктеп жатырмыз…'),
  failed: t('Голосовой ответ ещё не загружен.', 'Дауыстық жауап әлі жүктелмеді.'),
});

/* onState: '' when nothing is under way; otherwise why the review cannot be sent yet */
const VoiceAnswer = ({ id, voice, onChange, onState }) => {
  const rec = useRecorder('voice:' + id);
  const [failed, setFailed] = useState('');
  /* a finished recording goes up at once, so it is part of the saved draft; if it cannot, it stays here */
  const [send, busy] = useBusy(async () => {
    setFailed('');
    try {
      const { id: file_id } = await upload(rec.take.blob, 'voice');
      onChange({ file_id, seconds: rec.take.seconds });
      rec.reset();
    } catch (err) {
      setFailed(errorText(err));
    }
  });
  useEffect(() => {
    if (rec.take) send();
  }, [rec.take]);
  useEffect(() => {
    if (!failed) return;
    addEventListener('online', send);
    return () => removeEventListener('online', send);
  }, [failed]);
  const state = rec.state === 'recording' ? 'recording' : !rec.take ? '' : failed ? 'failed' : 'sending';
  useLayoutEffect(() => onState(state), [state]); // before the screen is drawn: the verdict buttons wait from the first moment
  if (state === 'failed')
    return html`<div class="stack">
      <${Player} src=${rec.take.url} seconds=${rec.take.seconds} label=${t('Голосовой ответ', 'Дауыстық жауап')} />
      <p class="error" role="alert">${failed}</p>
      <div class="actions">
        <button type="button" class="btn sm" onClick=${send}><${Icon} name="repeat" /><span>${t('Отправить ещё раз', 'Қайта жіберу')}</span></button>
        <button type="button" class="link" onClick=${rec.reset}><${Icon} name="trash" /><span>${t('Удалить голосовой ответ', 'Дауыстық жауапты жою')}</span></button>
      </div>
    </div>`;
  if (rec.state === 'recording') return html`<${RecordingNow} rec=${rec} stopLabel=${t('Готово', 'Дайын')} />`;
  if (voice)
    return html`<div class="stack">
      <${Player} fileId=${voice.file_id} seconds=${voice.seconds} label=${t('Голосовой ответ', 'Дауыстық жауап')} />
      <button type="button" class="link" onClick=${() => onChange(null)}><${Icon} name="trash" /><span>${t('Удалить голосовой ответ', 'Дауыстық жауапты жою')}</span></button>
    </div>`;
  return html`
    <button type="button" class="btn glassy" aria-busy=${String(busy || rec.state === 'asking')} onClick=${rec.start}>
      <${Icon} name="mic" /><span>${t('Ответить голосом', 'Дауыспен жауап беру')}</span>
    </button>
    ${rec.error && html`<p class="error" role="alert">${rec.error}</p>`}
  `;
};

export const ReviewPage = ({ id }) => {
  const s = useApp();
  const q = s.queue.find((x) => x.id === id);
  if (q) return html`<${ReviewForm} key=${q.id} s=${s} q=${q} />`;
  return html`
    <${Head} back=${['tasks', t('Все задания', 'Барлық тапсырма')]} title=${t('Запись уже разобрана', 'Жазба талданып қойған')} />
    <${Empty}>${
      s.queue.length
        ? html`<a class="link" href=${'#/review/' + s.queue[0].id}>${t('К следующей записи', 'Келесі жазбаға')}<${Icon} name="arrow" /></a>`
        : t('Все записи разобраны.', 'Барлық жазба талданды.')
    }<//>
  `;
};

/* What could not be saved yet, by recording. It is still there when she comes back to it */
const unsaved = new Map();
/* a moment she has begun to describe but not added counts as well */
const bodyOf = ({ moment, ...v }) =>
  moment?.text.trim() ? { ...v, moments: inOrder([...v.moments, { at: moment.at, mark: null, text: moment.text.trim() }]) } : v;
const inOrder = (moments) => moments.sort((a, b) => a.at - b.at);

const ReviewForm = ({ s, q }) => {
  const name = nameOf(s, q.student_id);
  const control = useRef();
  /* file_id: the recording this review is about */
  const [v, setV] = useState({
    marks: {},
    moments: [],
    comment: '',
    voice: null,
    moment: null,
    file_id: q.file_id,
    ...(unsaved.get(q.id) ?? q.draft),
  });
  const now = useRef(v); // the newest, for what ends later than it began
  const [draft, setDraft] = useState(q.draft ? 'kept' : ''); // '' | saving | kept | failed
  const [error, setError] = useState('');
  const [voice, setVoice] = useState('');
  const all = marks();
  const position = s.queue.indexOf(q) + 1;

  /* what is marked is saved as a draft a moment later: a closed tab loses nothing */
  const timer = useRef();
  const sending = useRef(false);
  const save = async () => {
    clearTimeout(timer.current);
    const what = unsaved.get(q.id);
    if (!what || sending.current) return;
    const ok = await change('PUT', `/submissions/${q.id}/draft`, bodyOf(what), {
      onError: (err) => {
        if (err.code === 'recording_replaced') return true; // said below, when the new recording is here
        if (err.code !== 'network') return void unsaved.delete(q.id);
        setDraft('failed');
        timer.current = setTimeout(save, 8000);
        return true;
      },
    });
    if (!ok || unsaved.get(q.id) !== what) return;
    unsaved.delete(q.id);
    setDraft('kept');
  };
  const set = (part) => {
    now.current = { ...now.current, ...part };
    unsaved.set(q.id, now.current);
    setV(now.current);
    setError('');
    setDraft('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 900);
  };
  useEffect(() => {
    const leave = () => {
      const what = unsaved.get(q.id);
      if (what) api('PUT', `/submissions/${q.id}/draft`, bodyOf(what), { keepalive: true }).catch(() => {});
    };
    save();
    addEventListener('online', save);
    addEventListener('pagehide', leave);
    return () => {
      removeEventListener('online', save);
      removeEventListener('pagehide', leave);
      save();
    };
  }, []);
  useEffect(() => {
    if (now.current.file_id === q.file_id) return;
    set({ file_id: q.file_id, moments: [], moment: null });
    toast(errorText({ code: 'recording_replaced' }));
  }, [q.file_id]);

  const [send, busy] = useBusy(async (verdict) => {
    clearTimeout(timer.current);
    sending.current = true;
    const ok = await change(
      'POST',
      `/submissions/${q.id}/review`,
      { ...bodyOf(now.current), verdict },
      {
        done:
          verdict === 'ok'
            ? t(`Разбор у ученицы: ${name}.`, `Талдау шәкіртте: ${name}.`)
            : t(`${name} прочитает ещё раз.`, `${name} тағы бір рет оқиды.`),
        onError: (err) => {
          if (err.code === 'review_empty' || err.code === 'review_reason') setError(errorText(err));
          else if (err.code !== 'recording_replaced') return false;
          return true;
        },
      },
    );
    if (!ok) {
      sending.current = false;
      return save();
    }
    unsaved.delete(q.id);
    const next = current().queue[0];
    go(next ? 'review/' + next.id : 'tasks', { replace: true });
  });

  const mark = (k, value) => {
    const { [k]: old, ...rest } = v.marks;
    set({ marks: old === value ? rest : { ...rest, [k]: value } });
  };
  return html`
    <${Head}
      back=${['tasks', t('Все задания', 'Барлық тапсырма')]}
      eyebrow=${s.queue.length > 1 ? t(`Запись ${position} из ${s.queue.length}`, `${position}-жазба, барлығы ${s.queue.length}`) : t('Разбор записи', 'Жазбаны талдау')}
      title=${name}
      lead=${q.title}
    />
    <div class="listen-bar"><${Player} key=${q.file_id} fileId=${q.file_id} seconds=${q.seconds} moments=${v.moments} control=${control} /></div>
    <div class="cols review-cols">
      <div class="stack">
        <section class="card glass" aria-label=${t('Отметки в записи', 'Жазбадағы белгілер')}>
          <${AddMoment}
            control=${control}
            moment=${v.moment}
            onChange=${(moment) => set({ moment })}
            onAdd=${(m) => set({ moments: inOrder([...v.moments, m]), moment: null })}
          />
          <${Moments} moments=${v.moments} control=${control} onRemove=${(i) => set({ moments: v.moments.filter((_, n) => n !== i) })} />
          ${q.note && html`<p class="note"><b>${t('Вопрос ученицы: ', 'Шәкірттің сұрағы: ')}</b>${q.note}</p>`}
        </section>
        <section class="card glass">
          <h2 class="h3">${t('Задание', 'Тапсырма')}</h2>
          ${q.steps.length > 0 && html`<ul class="dots">${q.steps.map((x, i) => html`<li key=${i}>${x}</li>`)}</ul>`}
          <p class="hint">
            ${t('Отправлено ', 'Жіберілген уақыты: ')}${dateShort(q.created_at)}, ${time(q.created_at)}.
          </p>
          <a class="link" href=${'#/students/' + q.student_id}>${t('Страница ученицы', 'Шәкірттің беті')}<${Icon} name="arrow" /></a>
          ${q.previous?.comment && html`<div><p class="mini">${t('В прошлый раз вы написали', 'Өткен жолы жазғаныңыз')}</p><p class="quote-text">${q.previous.comment}</p></div>`}
        </section>
      </div>
      <section class="card glass" aria-labelledby="marks-h">
        <h2 class="h3" id="marks-h">${t('Что получилось и что повторить', 'Не шықты және нені қайталау керек')}</h2>
        <div class="mk">
          ${Object.entries(all).map(
            ([k, m]) => html`
              <div class="mk-row" key=${k} role="group" aria-label=${m.name}>
                <button type="button" class="mk-btn ok" aria-pressed=${String(v.marks[k] === 'ok')} onClick=${() => mark(k, 'ok')}><${Icon} name="check" /><span>${m.ok}</span></button>
                <button type="button" class="mk-btn again" aria-pressed=${String(v.marks[k] === 'again')} onClick=${() => mark(k, 'again')}><${Icon} name="repeat" /><span>${m.again}</span></button>
              </div>
            `,
          )}
        </div>
        <div class="field">
          <label for="comment">${t('Комментарий', 'Пікір')}</label>
          <textarea class="input" id="comment" rows="4" maxlength="3000" value=${v.comment} onInput=${(e) => set({ comment: e.target.value })}></textarea>
          ${lengthText(v.comment, 3000) && html`<p class="hint">${lengthText(v.comment, 3000)}</p>`}
          <div class="pills">
            ${praise().map((x) => html`<button key=${x} type="button" class="pill-btn" onClick=${() => set({ comment: (v.comment.trim() + ' ' + x).trim() })}>${x}</button>`)}
          </div>
        </div>
        <${VoiceAnswer} id=${q.id} voice=${v.voice} onChange=${(answer) => set({ voice: answer })} onState=${setVoice} />
        ${error && html`<p class="error" role="alert">${error}</p>`}
        <div class="actions verdict">
          <button type="button" class="btn lg" aria-busy=${String(busy)} disabled=${busy || voice} onClick=${() => send('ok')}><${Icon} name="check" /><span>${t('Принять', 'Қабылдау')}</span></button>
          <button type="button" class="btn glassy lg" disabled=${busy || voice} onClick=${() => send('redo')}><${Icon} name="repeat" /><span>${t('Прочитать ещё раз', 'Тағы бір оқысын')}</span></button>
          <span class="hint" role="status">${voice ? waits()[voice] : draft && drafts()[draft]}</span>
        </div>
      </section>
    </div>
  `;
};
