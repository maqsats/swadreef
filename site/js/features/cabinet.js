/* The student cabinet: opening an encrypted record, the gate, the dashboard and the behaviour that keeps them alive. */
import { cabHome, cabinetGate, cabinetView, DAY, demo, lessonsDone, months, weekdays } from '../content/cabinet.js';
import { controls } from '../content/shell.js';
import { $, $$, btn, chips, esc, icon, glyph, out, section } from '../ui.js';

/* ───── Opening a record ───── */

/* Codes are Latin letters and digits. On a Russian or Kazakh layout the same keys give look-alike Cyrillic
   letters, so those are mapped back before everything else is stripped. */
export const norm = (raw) => {
  const map = cabinetGate().codeRules.lookalikes;
  return String(raw)
    .toUpperCase()
    .replace(/[А-ЯІ]/g, (c) => map[c] || c)
    .replace(/[^A-Z0-9]/g, '');
};

export const b64 = (x) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0));

const hex = (bytes) => [...bytes].map((x) => x.toString(16).padStart(2, '0')).join('');

/**
 * Look the code up in cabinet.json and decrypt its record. Resolves to the record (with its `id`),
 * or null when the code is too short or matches nothing. Throws 'no-crypto' or 'network'.
 * The parameters below are those of the records already issued: never change them.
 */
export const openCab = async (raw) => {
  const code = norm(raw);
  if (code.length < cabinetGate().codeRules.minLength) return null;
  if (!globalThis.crypto?.subtle) throw new Error('no-crypto');
  const res = await fetch('cabinet.json', { cache: 'no-store' });
  if (!res.ok) throw new Error('network');
  const db = await res.json();
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('swadreef-academy-cabinet'), iterations: 310000 },
      base,
      512,
    ),
  );
  const id = hex(bits.slice(32, 48));
  const rec = db[id];
  if (!rec) return null;
  const key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(rec.iv) }, key, b64(rec.d));
  return { ...JSON.parse(new TextDecoder().decode(plain)), id };
};

/* ───── Storage: the keys are shared with every earlier version of the site ───── */

const CODE_KEY = 'sw-code';
const hwKey = (d, i) => `sw-hw-${d.demo ? 'demo' : d.id}-${i}`;

const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* private mode: the state simply is not kept */
  }
};

/* ───── The next lesson ───── */

/** Nearest lesson at or after (now - 50 minutes) in Astana time (UTC+5), as a text line. Empty without a schedule. */
export const nextLesson = (days, now = Date.now()) => {
  const astana = now + 5 * 36e5;
  const slots = days
    .map(([weekday, time]) => {
      const [h, m] = String(time).split(':').map(Number);
      if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6 || !(h >= 0 && h < 24) || !(m >= 0 && m < 60)) return null;
      const x = new Date(astana);
      x.setUTCHours(h, m, 0, 0);
      x.setUTCDate(x.getUTCDate() + ((weekday - x.getUTCDay() + 7) % 7));
      if (+x < astana - 50 * 6e4) x.setUTCDate(x.getUTCDate() + 7);
      return +x;
    })
    .filter((x) => x !== null);
  if (!slots.length) return '';
  const x = new Date(Math.min(...slots));
  const day = weekdays()[x.getUTCDay()];
  const pad = (n) => String(n).padStart(2, '0');
  return `${day[0].toUpperCase() + day.slice(1)}, ${x.getUTCDate()} ${months()[x.getUTCMonth()]}, ${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}`;
};

/* ───── Markup ───── */

const https = (u) => /^https:\/\//.test(u || '');
const items = (x) => (Array.isArray(x) ? x : []);
const count = (x, max) => Math.min(max, Math.max(0, Math.floor(Number(x)) || 0));

const bar = (total, done) =>
  `<div class="cab-bar" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i${i < done ? ' class="on"' : ''}></i>`).join('')}</div>`;

const material = ([label, target]) => {
  if (https(target)) return out(target, `<span>${esc(label)}</span>${icon('out')}`, { class: 'chip' });
  if (!/^[\w-]+$/.test(String(target))) return '';
  return `<button type="button" class="chip" data-cab-shot="${esc(target)}" data-label="${esc(label)}">${esc(label)}${icon('expand')}</button>`;
};

const lessonRow = (d, [name, mats, hw], i, done, V) => {
  const state = i < done ? 'done' : i === done ? 'next' : '';
  const num =
    state === 'done'
      ? `<span class="cab-n" role="img" aria-label="${esc(V.done)}">${icon('check')}</span>`
      : `<span class="cab-n" aria-hidden="true">${i + 1}</span>`;
  const key = hwKey(d, i);
  const extras = [
    ...items(mats).filter(Array.isArray).map(material),
    hw
      ? `<label class="choice"><input type="checkbox" data-hw="${esc(key)}"${read(key) === '1' ? ' checked' : ''}><span>${V.homework}${esc(hw)}</span></label>`
      : '',
  ].join('');
  return `<li class="cab-row${state ? ` is-${state}` : ''}"${state === 'next' ? ' aria-current="step"' : ''}>${num}<div class="cab-row-body"><div class="cab-row-top"><h3>${esc(name)}</h3>${state === 'next' ? `<span class="chip solid">${V.upNext}</span>` : ''}</div>${extras ? `<div class="cab-extra">${extras}</div>` : ''}</div></li>`;
};

const nextCard = (d, V) => {
  const when = nextLesson(items(d.days));
  const join = https(d.meet) ? btn({ href: d.meet }, V.join, { kind: 'sun', arrow: true }) : `<p class="small">${V.meetSoon}</p>`;
  return `<div class="card plum cab-next b7" data-reveal><p class="eyebrow">${V.nextLesson}</p>${when ? `<p class="cab-when">${esc(when)}</p><p class="small">${V.astanaTime}</p>` : ''}${join}</div>`;
};

const progressCard = (d, V, total, done) => {
  const days = items(d.days).filter((x) => Array.isArray(x) && Number.isInteger(x[0]) && DAY()[x[0]]);
  return `<div class="card cab-progress b5" data-reveal style="--i:1"><p class="eyebrow">${V.monthProgress}</p><p class="cab-big">${lessonsDone({ done, total })}</p>${bar(total, done)}${
    days.length
      ? `<p class="eyebrow">${V.schedule}</p>${chips(
          days.map(([w, h]) => `<b>${DAY()[w]}</b> ${esc(h)}`),
          'solid',
        )}`
      : ''
  }</div>`;
};

const passport = (d, V) => {
  const icons = ['check', 'clock', 'arrow'];
  const tones = ['', 'sun', 'peach'];
  const cards = items(d.pass)
    .filter(Array.isArray)
    .map(
      ([title, text], i) =>
        `<li class="card" data-reveal style="--i:${i}">${glyph(icon(icons[i % 3]), { plain: true, tone: tones[i % 3], size: '3rem' })}<h3>${esc(title)}</h3><p>${esc(text)}</p></li>`,
    );
  return section(`<ul class="grid c3">${cards.join('')}</ul>`, { tone: 'deep', head: { title: V.passport } });
};

/** The dashboard. Demo and real records go through the same code. */
export const view = (d) => {
  const V = cabinetView();
  const les = items(d.les).filter(Array.isArray);
  const total = count(d.total, 60) || les.length;
  const done = Math.min(count(d.done, 60), total);
  const head = `<div class="cab-head" data-reveal><div class="stack" style="--gap:0.6rem"><h2 id="cab-title" tabindex="-1">${V.greeting}${esc(d.n)}</h2>${d.p ? `<p class="lead">${esc(d.p)}</p>` : ''}</div><button type="button" class="btn ghost sm" data-cab-exit>${d.demo ? V.closeDemo : V.leave}</button></div>`;
  const note = d.note
    ? `<div class="card lilac" data-reveal style="--i:2"><p class="eyebrow">${V.teacherNote}</p><p class="cab-note">${esc(d.note)}</p></div>`
    : '';
  const first = section(
    `${d.demo ? `<p class="note-box lilac cab-demo-note">${V.demoNote}</p>` : ''}${head}<div class="bento">${nextCard(d, V)}${progressCard(d, V, total, done)}${note}</div>`,
  );
  const lessons = section(
    `<div class="card cab-list" data-reveal><ol class="cab-les">${les.map((l, i) => lessonRow(d, l, i, done, V)).join('')}</ol></div>`,
    { tone: 'haze', head: { title: V.lessons } },
  );
  return first + lessons + passport(d, V);
};

const preview = () => {
  const p = cabHome().preview;
  const rows = p.lessons
    .map(
      (l) =>
        `<li class="cab-row is-${l.state}"><span class="cab-n">${l.state === 'done' ? icon('check') : l.number}</span><div class="cab-row-body"><h3>${esc(l.title)}</h3></div></li>`,
    )
    .join('');
  const days = chips(
    p.days.map(([w, h]) => `<b>${DAY()[w]}</b> ${h}`),
    'solid',
  );
  return `<div class="cab-peek" aria-hidden="true"><p class="eyebrow">${p.label}</p><p class="cab-big">${p.heading}</p>${bar(p.total, p.done)}${days}<ol class="cab-les">${rows}</ol></div>`;
};

export const gate = () => {
  const g = cabinetGate();
  const rules = g.codeRules;
  return section(
    `<div class="grid cab-gate"><form class="card cab-form" data-cab-form novalidate data-reveal><h2 id="cab-gate-title" tabindex="-1">${g.title}</h2><p>${g.lead}</p><div class="field"><label for="cab-code">${g.codeLabel}</label><input class="input cab-code" id="cab-code" name="code" type="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" enterkeyhint="go" maxlength="${rules.maxLength}" aria-describedby="cab-hint cab-err"><p class="hint" id="cab-hint">${g.codeHint}</p><p class="error cab-err" id="cab-err" aria-live="polite"></p></div><label class="choice"><input type="checkbox" id="cab-keep"><span>${g.keep}</span></label><button class="btn" type="submit">${g.submit}</button></form><div class="card lilac cab-offer" data-reveal style="--i:1"><h3>${g.demo.title}</h3><p>${g.demo.lead}</p>${preview()}<button type="button" class="btn ghost" data-cab-demo>${g.demo.open}</button></div></div>`,
  );
};

/* ───── State and behaviour ───── */

let current = null; // null, 'demo' or the decrypted record: survives a language switch, ends with Exit
let restoring = null; // a remembered code that is being opened right now
let onOpened = null; // redraws the cabinet that is on screen now, for a code check that outlives its own page

export const cabinetHtml = () => (current ? view(current === 'demo' ? demo() : current) : gate());

export const mountCabinet = (root, signal) => {
  const box = $('[data-cab-root]', root);
  const sheet = $('#sheet');
  const errors = cabinetGate().errors;
  let opener = null; // the button that opened a material in the sheet
  let busy = false;

  /** Replace the gate by the dashboard or back; `focus` moves the reader to the new heading. */
  const paint = (focus) => {
    box.innerHTML = cabinetHtml();
    const reveal = $$('[data-reveal]', box);
    reveal.forEach((el) => el.classList.add('seen'));
    if (focus) $(current ? '#cab-title' : '#cab-gate-title', box)?.focus();
  };

  const fail = (form, text) => {
    const field = $('#cab-code', form);
    $('#cab-err', form).textContent = text;
    field.setAttribute('aria-invalid', 'true');
    field.focus();
  };

  const open = async (form) => {
    const field = $('#cab-code', form);
    const raw = field.value;
    const keep = $('#cab-keep', form).checked;
    $('#cab-err', form).textContent = '';
    field.removeAttribute('aria-invalid');
    if (norm(raw).length < cabinetGate().codeRules.minLength) return fail(form, errors.short);
    const submit = $('[type="submit"]', form);
    busy = true;
    submit.disabled = true;
    let rec = null;
    let problem = errors.unknown;
    try {
      rec = await openCab(raw);
    } catch (err) {
      problem = err?.message === 'no-crypto' ? errors.noCrypto : errors.network;
    }
    busy = false;
    if (rec) {
      current = rec;
      if (keep) write(CODE_KEY, raw);
    }
    /* The page was redrawn while the code was being checked (a language switch): the cabinet on screen now takes over */
    if (signal.aborted) return rec ? onOpened?.() : undefined;
    if (!rec) {
      submit.disabled = false;
      return fail(form, problem);
    }
    paint(true);
  };

  onOpened = () => paint(false);
  const mine = onOpened;
  signal.addEventListener('abort', () => {
    if (onOpened === mine) onOpened = null;
  });

  const leave = (toDemo) => {
    current = toDemo ? 'demo' : null;
    write(CODE_KEY, null); // the demo and Exit both forget the device
    paint(true);
  };

  box.addEventListener(
    'submit',
    (e) => {
      e.preventDefault();
      if (!busy) open(e.target);
    },
    { signal },
  );
  box.addEventListener(
    'input',
    (e) => {
      if (e.target.id !== 'cab-code') return;
      e.target.removeAttribute('aria-invalid');
      $('#cab-err', box).textContent = '';
    },
    { signal },
  );
  box.addEventListener(
    'click',
    (e) => {
      const el = e.target.closest('button');
      if (!el) return;
      if (el.hasAttribute('data-cab-demo')) leave(true);
      else if (el.hasAttribute('data-cab-exit')) leave(false);
      else if (el.dataset.cabShot) showShot(el);
    },
    { signal },
  );
  box.addEventListener(
    'change',
    (e) => {
      const key = e.target.dataset?.hw;
      if (key) write(key, e.target.checked ? '1' : null);
    },
    { signal },
  );

  /* Materials that are pictures open in the shared sheet. */
  const showShot = (el) => {
    const label = esc(el.dataset.label);
    opener = el;
    sheet.innerHTML = `<div class="sheet-head"><h2 id="cab-shot-title">${label}</h2><button type="button" class="round-btn" data-cab-close aria-label="${esc(controls().closeDialog)}">${icon('close')}</button></div><div class="sheet-body cab-shot"><img src="img/${esc(el.dataset.cabShot)}.webp" width="1400" height="980" alt="${label}"></div>`;
    sheet.setAttribute('aria-labelledby', 'cab-shot-title');
    sheet.showModal();
  };
  sheet.addEventListener(
    'click',
    (e) => {
      if (e.target.closest('[data-cab-close]')) sheet.close();
    },
    { signal },
  );
  sheet.addEventListener(
    'close',
    () => {
      sheet.removeAttribute('aria-labelledby');
      opener?.focus();
      opener = null;
    },
    { signal },
  );
  signal.addEventListener('abort', () => opener && sheet.close());

  restore(signal, (rec) => {
    current = rec;
    // The reader may already be typing: only take focus while nothing inside the page has it.
    const idle = !box.contains(document.activeElement);
    paint(false);
    if (idle) $('#cab-title', box)?.focus({ preventScroll: true });
  });
};

/** A remembered code opens the cabinet by itself, but only while the cabinet page is on screen. */
const restore = async (signal, done) => {
  const code = read(CODE_KEY);
  if (current || !code) return;
  restoring ??= openCab(code).finally(() => (restoring = null));
  try {
    const rec = await restoring;
    /* A code that opens nothing any more is forgotten, so later visits do not repeat the slow check */
    if (rec === null) write(CODE_KEY, null);
    if (rec && !current && !signal.aborted) done(rec);
  } catch {
    /* the gate stays; the student can type the code again */
  }
};
