/* Enrolment form: choices in the 'enroll' slice, name and contact only in memory, live recap, WhatsApp request. */
import { programs } from '../content/programs.js';
import { waLink } from '../content/site.js';
import {
  copyResult,
  enrollForm,
  enrollMessage,
  enrollPrice,
  enrollResult,
  formatOptions,
  languageOptions,
  programOptions,
  timeSummary,
} from '../content/enroll.js';
import { copyRequest } from '../content/shell.js';
import { mountSlotPicker, readEnroll, saveEnroll, slotPickerHtml } from './slots.js';
import { handedOver, keep } from '../hot.js';
import { $, $$, btn, esc, out } from '../ui.js';

// Never written to storage. Module memory survives a language switch (which rebuilds the page)
// and is handed over when a newly published version reloads the page.
const text = (value) => (typeof value === 'string' ? value : '');
const memory = { name: text(handedOver('enroll')?.name), contact: text(handedOver('enroll')?.contact) };
keep('enroll', () => ({ ...memory }));

const options = () => ({
  program: programOptions(
    programs()
      .slice(0, 2)
      .map((p) => p.name),
  ),
  format: formatOptions(),
  lessonLang: languageOptions(),
});

const timeOf = (state) => timeSummary({ format: state.format, slots: state.slots, other: state.freeTime });

/** The text of the request: what "send in WhatsApp" opens and "copy the text" copies. */
export const requestText = (state = readEnroll()) => {
  const o = options();
  return enrollMessage({
    name: memory.name.trim(),
    program: o.program[state.program],
    format: o.format[state.format],
    language: o.lessonLang[state.lessonLang],
    contact: memory.contact.trim(),
    time: timeOf(state),
  });
};

/* ───── Markup ───── */

const radioStep = (key, question, labels, selected) =>
  `<fieldset class="step"><legend>${question}</legend><div class="choices">${labels
    .map(
      (label, i) =>
        `<label class="choice"><input type="radio" name="${key}" value="${i}"${i === selected ? ' checked' : ''}><span>${label}</span></label>`,
    )
    .join('')}</div></fieldset>`;

const textField = (id, name, f, auto) =>
  `<div class="field"><label for="${id}">${f.label}</label><input class="input" id="${id}" name="${name}" type="text" autocomplete="${auto}" value="${esc(memory[name])}"${f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ''}></div>`;

const recapRows = (state) => {
  const r = enrollResult().recap;
  const o = options();
  return [
    [r.program, o.program[state.program]],
    [r.format, o.format[state.format]],
    [r.language, o.lessonLang[state.lessonLang]],
    [r.time, timeOf(state) || r.timeEmpty],
  ];
};

const recapHtml = (state) => {
  const r = enrollResult();
  return `<aside class="card enroll-recap" aria-labelledby="recap-title"><h2 id="recap-title">${r.title}</h2><dl class="recap">${recapRows(
    state,
  )
    .map(([k, v]) => `<div><dt>${k}</dt><dd data-recap>${esc(v)}</dd></div>`)
    .join(
      '',
    )}</dl><p class="recap-price" data-price>${esc(enrollPrice(state.format))}</p>${btn({ href: waLink(requestText(state)) }, r.send, { lead: 'whatsapp', 'data-send': true })}<button type="button" class="link recap-copy" data-copy>${r.copy}</button><div class="recap-out" data-copy-out role="status"></div><p class="small muted">${r.note}</p></aside>`;
};

export const enrollHtml = () => {
  const f = enrollForm();
  const state = readEnroll();
  const o = options();
  return `<div class="enroll"><form class="enroll-form" data-enroll novalidate>${radioStep('program', f.questions.program, o.program, state.program)}${radioStep('format', f.questions.format, o.format, state.format)}${radioStep('lessonLang', f.questions.language, o.lessonLang, state.lessonLang)}<fieldset class="step"><legend>${f.questions.time}</legend>${slotPickerHtml()}</fieldset><fieldset class="step"><legend>${f.contactTitle}</legend><div class="stack" style="--gap:1.1rem">${textField('enroll-name', 'name', f.fields.name, 'given-name')}${textField('enroll-contact', 'contact', f.fields.contact, 'off')}</div></fieldset></form>${recapHtml(state)}</div>`;
};

/** "What happens next" and the direct contacts. */
export const enrollExtrasHtml = () => {
  const f = enrollForm();
  const diag = f.diagnostics
    ? `<div class="actions">${btn({ href: waLink(f.diagnostics.message) }, f.diagnostics.label, { kind: 'ghost', lead: 'whatsapp' })}</div>`
    : '';
  return `<div class="split lean"><div class="stack" style="--gap:1.5rem" data-reveal><h2>${f.next.title}</h2><ol class="steps">${f.next.items.map((x) => `<li><p>${x}</p></li>`).join('')}</ol></div><div class="card" data-reveal style="--i:1"><h3>${f.direct.title}</h3><div class="actions">${btn({ href: f.direct.whatsapp.href }, f.direct.whatsapp.label, { kind: 'ghost', lead: 'whatsapp' })}${btn({ href: f.direct.instagram.href }, f.direct.instagram.label, { kind: 'ghost', lead: 'instagram' })}</div><p class="small muted">${f.direct.place}</p>${diag}</div></div>`;
};

/* ───── Behaviour ───── */

export const mountEnroll = (root, signal) => {
  const form = $('[data-enroll]', root);
  if (!form) return;
  const recap = $('.enroll-recap', root);
  const copyOut = $('[data-copy-out]', recap);

  const syncRadios = (state) => $$('input[type="radio"]', form).forEach((r) => (r.checked = Number(r.value) === state[r.name]));

  const update = () => {
    const state = readEnroll();
    syncRadios(state);
    $$('[data-recap]', recap).forEach((dd, i) => (dd.textContent = recapRows(state)[i][1]));
    $('[data-price]', recap).textContent = enrollPrice(state.format);
    $('[data-send]', recap).href = waLink(requestText(state));
    copyOut.replaceChildren(); // a copied text would be out of date now
  };

  const refreshSlots = mountSlotPicker(form, signal, update);

  form.addEventListener('submit', (e) => e.preventDefault(), { signal });

  form.addEventListener(
    'change',
    (e) => {
      const r = e.target;
      if (r.type !== 'radio') return;
      saveEnroll({ [r.name]: Number(r.value) });
      if (r.name === 'format') refreshSlots();
      update();
    },
    { signal },
  );

  form.addEventListener(
    'input',
    (e) => {
      if (e.target.name in memory) {
        memory[e.target.name] = e.target.value;
        update();
      }
    },
    { signal },
  );

  const showCopied = () => {
    const ig = copyResult().instagram;
    copyOut.innerHTML = `<p class="small">${esc(copyRequest().done)}${out(ig.href, esc(ig.label), { class: 'link' })}</p>`;
  };

  const showText = (text) => {
    copyOut.innerHTML = `<div class="field"><label for="enroll-text">${copyRequest().textareaLabel}</label><textarea class="input recap-text" id="enroll-text" rows="8" readonly>${esc(text)}</textarea></div>`;
    const area = $('textarea', copyOut);
    area.focus();
    area.select();
  };

  // writeText is called straight from the click, as browsers require; the textarea is the way out when it is refused.
  recap.addEventListener(
    'click',
    (e) => {
      if (!e.target.closest('[data-copy]')) return;
      const text = requestText();
      if (!navigator.clipboard?.writeText) return showText(text);
      navigator.clipboard.writeText(text).then(showCopied, () => showText(text));
    },
    { signal },
  );
};
