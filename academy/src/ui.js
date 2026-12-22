/* Building blocks of the screens: headings, dialogs, form fields, bars and lists of choices. */
import { html, Icon, placeOf, t, toast, useBusy, useEffect, useId, useLayoutEffect, useRef, useState } from './lib.js';
import { errorText, WEEK, weekdays } from './text.js';

export const Head = ({ eyebrow, title, lead, back, children }) => html`
  <header class="view-head">
    ${back && html`<a class="back" href=${'#/' + back[0]}><${Icon} name="left" /><span>${back[1]}</span></a>`}
    ${eyebrow && html`<p class="eyebrow">${eyebrow}</p>`}
    <div class="view-title">
      <div>
        <h1 tabindex="-1">${title}</h1>
        ${lead && html`<p class="lead">${lead}</p>`}
      </div>
      ${children && html`<div class="actions">${children}</div>`}
    </div>
  </header>
`;

export const Meter = ({ value, label }) =>
  html`<div class="meter" role="img" aria-label=${label}><i style=${{ '--p': Math.max(0, Math.min(100, value)) + '%' }}></i></div>`;

export const Empty = ({ icon = 'check', children }) =>
  html`<div class="card glass empty"><${Icon} name=${icon} /><div>${children}</div></div>`;

/** A row of choices where one is on. options: [[value, label, count?], ...] */
export const Seg = ({ label, options, value, onChange }) => html`
  <div class="seg" role="group" aria-label=${label}>
    ${options.map(
      ([v, text, count]) =>
        html`<button key=${v} type="button" aria-pressed=${String(v === value)} onClick=${() => onChange(v)}>
          ${text}${count ? html`<span class="count">${count}</span>` : null}
        </button>`,
    )}
  </div>
`;

/* The demo's people have no phones and no video room: a press says what would open */
const staged = (href) =>
  href.startsWith('https://wa.me/')
    ? t('Это демо. В настоящем кабинете здесь откроется WhatsApp.', 'Бұл демо. Нағыз кабинетте осы жерде WhatsApp ашылады.')
    : href.startsWith('https://meet.example.com/')
      ? t('Это демо. В настоящем кабинете здесь откроется видеоурок.', 'Бұл демо. Нағыз кабинетте осы жерде бейнесабақ ашылады.')
      : '';

/** An outside link that opens in a new tab. */
export const Out = ({ href, children, ...rest }) => {
  const instead = DEMO && staged(href);
  return html`<a
    href=${href}
    target="_blank"
    rel="noopener noreferrer"
    onClick=${instead ? (e) => (e.preventDefault(), toast(instead)) : undefined}
    ...${rest}
    >${children}</a
  >`;
};

/** A button that is busy while its work runs. */
export const Action = ({ run, icon, children, class: cls = 'btn', disabled, ...rest }) => {
  const [go, busy] = useBusy(run);
  return html`<button type="button" class=${cls} disabled=${disabled} aria-busy=${String(busy)} onClick=${go} ...${rest}>
    ${icon && html`<${Icon} name=${icon} />`}<span>${children}</span>
  </button>`;
};

/* ───── dialogs ───── */

/** A window over the page, a sheet from below on a phone. It is open for as long as it is rendered. */
export const Dialog = ({ title, onClose, children, wide = false }) => {
  const ref = useRef();
  const typed = useRef(false);
  const over = useRef(false);
  const [asking, ask] = useState(false);
  /* what she has typed or chosen in a form is not thrown away by a slip */
  const leave = () => (typed.current && ref.current.querySelector('form') ? ask(true) : onClose());
  useLayoutEffect(() => {
    const el = ref.current;
    const from = document.activeElement;
    const place = placeOf(from);
    el.showModal();
    /* start in the first field on a computer; on a phone the keyboard would cover the window */
    if (matchMedia('(hover: hover)').matches) el.querySelector('[data-autofocus], .dlg-body input, .dlg-body textarea')?.focus();
    return () => {
      over.current = true;
      if (el.open) el.close();
      if (from?.isConnected) from.focus({ preventScroll: true });
      /* the button that opened the window may go together with what it was about, once the new state is shown */
      if (from !== document.body)
        setTimeout(
          () => (document.activeElement === document.body || !from?.isConnected) && !document.querySelector('dialog[open]') && place(),
        );
    };
  }, []);
  return html`
    <dialog
      ref=${ref}
      class=${'dlg' + (wide ? ' wide' : '')}
      aria-labelledby="dlg-title"
      onKeyDown=${(e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        if (asking) ask(false);
        else leave();
      }}
      onCancel=${(e) => {
        if (e.target !== ref.current) return; // the file picker sends "cancel" too
        e.preventDefault(); // the "back" of a phone
        leave();
      }}
      onClose=${(e) => e.target === ref.current && !over.current && onClose()}
      onInput=${() => (typed.current = true)}
      onClick=${(e) => e.target.closest?.('[aria-pressed]') && (typed.current = true)}
      onPointerDown=${(e) => e.target === ref.current && leave()}
    >
      <div class="dlg-in">
        <div class="dlg-head">
          <h2 id="dlg-title">${title}</h2>
          <button type="button" class="round" aria-label=${t('Закрыть', 'Жабу')} onClick=${leave}><${Icon} name="close" /></button>
        </div>
        <div class="dlg-body">${children}</div>
        ${
          asking &&
          html`<div class="dlg-ask" role="alertdialog" aria-labelledby="dlg-ask">
          <p id="dlg-ask">${t('Закрыть и не сохранять?', 'Сақтамай жабу керек пе?')}</p>
          <div class="actions">
            <button type="button" class="btn sm" ref=${(el) => el?.focus()} onClick=${() => ask(false)}>${t('Остаться', 'Қалу')}</button>
            <button type="button" class="btn sm glassy" onClick=${onClose}>${t('Не сохранять', 'Сақтамау')}</button>
          </div>
        </div>`
        }
      </div>
    </dialog>
  `;
};

/** "Are you sure?" for what cannot be taken back. */
export const Confirm = ({ title, text, yes, run, onClose, danger = true }) => html`
  <${Dialog} title=${title} onClose=${onClose}>
    <p>${text}</p>
    <div class="actions end">
      <button type="button" class="btn glassy" onClick=${onClose}>${t('Отмена', 'Болдырмау')}</button>
      <${Action} class=${'btn' + (danger ? ' danger' : '')} run=${async () => (await run()) !== null && onClose()}>${yes}<//>
    </div>
  <//>
`;

/* ───── forms ───── */

/**
 * State of a form. `send(values)` makes the request with change(..., { onError }) and resolves to its answer.
 * An error about a field is shown under that field.
 */
export const useForm = (initial, send) => {
  const id = useId(); // a window may have a field with the same name as the page under it
  const [v, setV] = useState(initial);
  const [error, setError] = useState(null);
  const set = (name, value) => {
    setV((old) => ({ ...old, [name]: value }));
    setError((e) => (e?.field === name || e?.field === undefined ? null : e));
  };
  const fail = (err) => {
    setError({ field: err.extra?.field, text: errorText(err) });
    return true;
  };
  const el = useRef(); // the form on the page
  const [run, busy] = useBusy(async () => {
    setError(null);
    return send(v, fail);
  });
  /* outside of useBusy: a second Enter while the first is on its way must not send the form the browser's own way */
  const submit = (e) => {
    e?.preventDefault();
    if (e) el.current = e.currentTarget;
    return run();
  };
  /* take the reader to the field that has to be corrected; what no field shows is said next to the button */
  useEffect(() => {
    if (!error?.field) return;
    const field = (el.current ?? document).querySelector(`[data-field="${error.field}"]`);
    if (!field) return setError({ text: error.text });
    (field.querySelector('.slot-row.bad input') ?? field.querySelector('input, textarea, select'))?.focus();
  }, [error]);
  return { id, v, set, submit, busy, error, fail, setError };
};

export const Field = ({ name, label, hint, form, children, optional = false }) => {
  const error = form.error?.field === name ? form.error.text : '';
  return html`
    <div class=${'field' + (error ? ' bad' : '')} data-field=${name}>
      <label for=${form.id + name}>${label}${optional && html` <small>${t('необязательно', 'міндетті емес')}</small>`}</label>
      ${children} ${hint && !error && html`<p class="hint" id=${form.id + name + '-help'}>${hint}</p>`}
      ${error && html`<p class="error" role="alert" id=${form.id + name + '-help'}>${error}</p>`}
    </div>
  `;
};
export const lengthText = (v, max) => (v?.length > max * 0.8 ? t(`${v.length} из ${max} знаков`, `${v.length} / ${max} таңба`) : '');
const described = (name, hint, form) => (hint || form.error?.field === name ? form.id + name + '-help' : undefined);

export const Input = ({ form, name, label, hint, optional, ...rest }) => html`
  <${Field} name=${name} label=${label} hint=${hint} form=${form} optional=${optional}>
    <input
      class="input"
      id=${form.id + name}
      name=${name}
      value=${form.v[name]}
      aria-describedby=${described(name, hint, form)}
      aria-invalid=${form.error?.field === name ? 'true' : undefined}
      onInput=${(e) => form.set(name, e.target.value)}
      ...${rest}
    />
  <//>
`;

/** What somebody has written: line by line, with its addresses to press on. */
export const Words = ({ text, class: cls = '' }) => html`
  <p class=${('pre ' + cls).trim()} dir="auto">
    ${text.split(/(https?:\/\/[^\s<>"«»]*[^\s<>"«».,;:!?)\]])/i).map((x, i) => (i % 2 ? html`<a href=${x} target="_blank" rel="noopener noreferrer">${x}</a>` : x))}
  </p>
`;

/** max: how long it may be. Nothing is cut off: near the end she sees how much there is, and the server has the last word. */
export const Area = ({ form, name, label, hint, optional, rows = 3, max = Infinity, ...rest }) => html`
  <${Field} name=${name} label=${label} hint=${lengthText(form.v[name], max) || hint} form=${form} optional=${optional}>
    <textarea
      class="input"
      id=${form.id + name}
      name=${name}
      rows=${rows}
      value=${form.v[name]}
      aria-describedby=${described(name, lengthText(form.v[name], max) || hint, form)}
      aria-invalid=${form.error?.field === name ? 'true' : undefined}
      onInput=${(e) => form.set(name, e.target.value)}
      ...${rest}
    ></textarea>
  <//>
`;

/** options: [[value, label], ...] */
export const Select = ({ form, name, label, hint, options }) => html`
  <${Field} name=${name} label=${label} hint=${hint} form=${form}>
    <select class="input" id=${form.id + name} name=${name} value=${form.v[name]} onChange=${(e) => form.set(name, e.target.value)}>
      ${options.map(([v, text]) => html`<option key=${v} value=${v} selected=${v === form.v[name]}>${text}</option>`)}
    </select>
  <//>
`;

export const Password = ({ form, name = 'password', label, hint, autocomplete }) => {
  const [shown, show] = useState(false);
  return html`
    <${Field} name=${name} label=${label} hint=${hint} form=${form}>
      <div class="with-eye">
        <input
          class="input"
          id=${form.id + name}
          name=${name}
          type=${shown ? 'text' : 'password'}
          autocomplete=${autocomplete}
          autocapitalize="none"
          spellcheck=${false}
          value=${form.v[name]}
          aria-describedby=${described(name, hint, form)}
          aria-invalid=${form.error?.field === name ? 'true' : undefined}
          onInput=${(e) => form.set(name, e.target.value)}
        />
        <button
          type="button"
          class="eye"
          aria-pressed=${String(shown)}
          aria-label=${t('Показать пароль', 'Құпиясөзді көрсету')}
          onClick=${() => show(!shown)}
        >
          <${Icon} name="eye" />
        </button>
      </div>
    <//>
  `;
};

/** The error that belongs to no field, and the button that sends the form. */
export const Submit = ({ form, children, class: cls = 'btn', wide = false }) => html`
  ${form.error && !form.error.field && html`<p class="error" role="alert">${form.error.text}</p>`}
  <button class=${cls + (wide ? ' wide' : '')} type="submit" aria-busy=${String(form.busy)}><span>${children}</span></button>
`;

export const Check = ({ checked, onChange, children, disabled }) => html`
  <label class="check"
    ><input type="checkbox" checked=${checked} disabled=${disabled} onChange=${(e) => onChange(e.target.checked)} /><span>${children}</span></label
  >
`;

/** Weekly lesson times. value: [[weekday, 'HH:MM'], ...]. busy(slot): who else has a lesson then. */
export const Slots = ({ form, name = 'slots', label, hint, busy = () => '' }) => {
  const value = form.v[name];
  const wrong = (i) => !value[i][1] || value.findIndex((s) => String(s) === String(value[i])) < i;
  const put = (i, part, x) =>
    form.set(
      name,
      value.map((s, n) => (n === i ? (part ? [s[0], x] : [Number(x), s[1]]) : s)),
    );
  const add = () => {
    const last = value.at(-1);
    form.set(name, [...value, last ? [(last[0] + 2) % 7, last[1]] : [1, '15:00']]);
  };
  const error = form.error?.field === name ? form.error.text : '';
  const taken = [...new Set(value.map(busy).filter(Boolean))];
  return html`
    <fieldset class="field" data-field=${name}>
      <legend>${label}</legend>
      ${value.map(
        ([day, time], i) => html`
          <div class=${'slot-row' + (error && wrong(i) ? ' bad' : '')} key=${i}>
            <select class="input" aria-label=${t('День недели', 'Апта күні')} value=${day} onChange=${(e) => put(i, 0, e.target.value)}>
              ${WEEK.map((d) => html`<option key=${d} value=${d} selected=${d === day}>${weekdays()[d]}</option>`)}
            </select>
            <input class="input" type="time" required aria-label=${t('Время', 'Уақыт')} value=${time} onInput=${(e) => put(i, 1, e.target.value)} />
            <button
              type="button"
              class="round"
              aria-label=${t('Убрать это время', 'Бұл уақытты алып тастау')}
              onClick=${() =>
                form.set(
                  name,
                  value.filter((_, n) => n !== i),
                )}
            >
              <${Icon} name="close" />
            </button>
          </div>
        `,
      )}
      ${
        value.length < 7 &&
        html`<button type="button" class="link" onClick=${add}><${Icon} name="plus" /><span>${t('Добавить время', 'Уақыт қосу')}</span></button>`
      }
      ${taken.length > 0 && html`<p class="note warn">${t('В это время уже занимаются: ', 'Бұл уақытта сабақ бар: ')}${taken.join(', ')}</p>`}
      ${error ? html`<p class="error" role="alert">${error}</p>` : hint && html`<p class="hint">${hint}</p>`}
    </fieldset>
  `;
};

/** Several people out of a list. value: array of ids. */
export const People = ({ label, people, value, onChange, error }) => {
  const all = people.length > 0 && people.every((p) => value.includes(p.id));
  return html`
    <fieldset class="field" data-field="student_ids">
      <legend>${label}</legend>
      <div class="pills">
        ${
          people.length > 2 &&
          html`<button type="button" class="pill-all" aria-pressed=${String(all)} onClick=${() => onChange(all ? [] : people.map((p) => p.id))}>
          ${t('Все', 'Барлығы')}
        </button>`
        }
        ${people.map(
          (p) => html`
            <label class="pill" key=${p.id}>
              <input
                type="checkbox"
                checked=${value.includes(p.id)}
                onChange=${(e) => onChange(e.target.checked ? [...value, p.id] : value.filter((x) => x !== p.id))}
              /><span>${p.name}</span>
            </label>
          `,
        )}
      </div>
      ${error && html`<p class="error" role="alert">${error}</p>`}
    </fieldset>
  `;
};

export const Avatar = ({ name }) => html`<span class="avatar" aria-hidden="true">${(name.trim()[0] ?? '?').toUpperCase()}</span>`;

export const copy = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    toast(t('Скопировано.', 'Көшірілді.'));
  } catch {
    toast(t('Не получилось скопировать. Выделите ссылку и скопируйте сами.', 'Көшірілмеді. Сілтемені белгілеп, өзіңіз көшіріңіз.'), {
      bad: true,
    });
  }
};
