/* Weekly time-slot picker, shared by the price page and the enrolment form. Choices live in the 'enroll' store slice. */
import { getLang } from '../i18n.js';
import { DATA } from '../content/site.js';
import { DAY } from '../content/cabinet.js';
import { freeWindows, groupTime, slotLabel, slotReplaced, timePicker, weekdaysFull } from '../content/enroll.js';
import { get, patch } from '../store.js';
import { $, esc, icon, say } from '../ui.js';

const WEEK = [1, 2, 3, 4, 5, 6, 0]; // Monday first, Sunday last
const MAX_SLOTS = 2;

const dayOf = (slot) => Number(String(slot).split('|')[0]);
const times = (day) => DATA.free[day] || [];
const isFree = (slot) => times(dayOf(slot)).includes(String(slot).split('|')[1]);

/** Pure slot rules: a chosen slot is removed; one slot per day; at most two. `replaced` is the slot that was dropped. */
export const pickSlot = (slots, slot) => {
  if (slots.includes(slot)) return { slots: slots.filter((s) => s !== slot), replaced: '' };
  const sameDay = slots.find((s) => dayOf(s) === dayOf(slot));
  const replaced = sameDay || (slots.length >= MAX_SLOTS ? slots[0] : '');
  return { slots: [...slots.filter((s) => dayOf(s) !== dayOf(slot)), slot].slice(-MAX_SLOTS), replaced };
};

/** The enrolment choices with defaults filled in and stale values dropped (a slot may have been taken since). */
export const readEnroll = () => {
  const s = get('enroll', {});
  const index = (v, max, fallback) => (Number.isInteger(v) && v >= 0 && v <= max ? v : fallback);
  const slots = [];
  for (const v of Array.isArray(s.slots) ? s.slots : []) {
    if (isFree(v) && !slots.some((x) => dayOf(x) === dayOf(v))) slots.push(v);
  }
  return {
    program: index(s.program, 2, 2),
    format: index(s.format, 2, 2),
    lessonLang: index(s.lessonLang, 1, getLang() === 'kk' ? 1 : 0),
    slots: slots.slice(-MAX_SLOTS),
    freeTime: typeof s.freeTime === 'string' ? s.freeTime : '',
  };
};

export const saveEnroll = (fields) => patch('enroll', fields);

/* ───── Markup ───── */

const timesHtml = (day, slots) =>
  `<div class="slot-times" role="group" aria-label="${esc(weekdaysFull()[day])}">${times(day)
    .map((h) => {
      const slot = `${day}|${h}`;
      return `<button type="button" class="chip slot" data-slot="${slot}" aria-pressed="${slots.includes(slot)}">${h}</button>`;
    })
    .join('')}</div>`;

const daysHtml = (view, slots) => {
  const p = timePicker();
  return `<div class="slot-days" role="group" aria-label="${esc(p.days)}">${WEEK.map((d) => {
    const n = times(d).length;
    const mine = slots.some((s) => dayOf(s) === d);
    return `<button type="button" class="slot-day" data-day="${d}" aria-pressed="${view.day === d}"${n ? '' : ' disabled'}><b>${DAY()[d]}</b><span>${n ? freeWindows(n) : p.none}</span>${mine ? icon('check') : ''}</button>`;
  }).join('')}</div>`;
};

const listHtml = (view, slots) => {
  const names = weekdaysFull();
  if (view.day >= 0) {
    return `<div class="slot-one"><div class="slot-one-head"><p class="slot-dayname">${names[view.day]}</p><button type="button" class="link slot-toggle" data-day="-1">${timePicker().wholeWeek}</button></div>${timesHtml(view.day, slots)}</div>`;
  }
  return `<ul class="slot-week">${WEEK.filter((d) => times(d).length)
    .map((d) => `<li><p class="slot-dayname">${names[d]}</p>${timesHtml(d, slots)}</li>`)
    .join('')}</ul>`;
};

const otherHtml = (view, enroll) => {
  const p = timePicker();
  return `<div class="slot-more"><button type="button" class="link slot-toggle" data-other aria-expanded="${view.other}" aria-controls="slot-more-field">${p.other}</button><div class="field" id="slot-more-field"${view.other ? '' : ' hidden'}><label for="slot-free">${p.otherLabel}</label><input class="input" id="slot-free" data-free type="text" autocomplete="off" placeholder="${esc(p.otherPlaceholder)}" value="${esc(enroll.freeTime)}"></div></div>`;
};

const noteHtml = (view, slots) => {
  const p = timePicker();
  return `<div class="slot-note">${view.replaced ? `<p class="note-box slot-replaced">${esc(slotReplaced(view.replaced))}</p>` : ''}${slots.length ? `<p><b>${p.chosen}${esc(slots.map(slotLabel).join(', '))}</b></p>` : ''}<p class="hint">${p.hint}</p></div>`;
};

const groupHtml = (enroll) => {
  const g = groupTime();
  return `<div class="field"><label for="slot-free">${g.label}</label><input class="input" id="slot-free" data-free type="text" autocomplete="off" value="${esc(enroll.freeTime)}"></div><p class="hint">${g.note}</p>`;
};

const inner = (view, enroll, byFormat) =>
  byFormat && enroll.format === 1
    ? groupHtml(enroll)
    : daysHtml(view, enroll.slots) + listHtml(view, enroll.slots) + otherHtml(view, enroll) + noteHtml(view, enroll.slots);

let keptDay = -1; // the weekday the visitor opened last: survives a language switch

const freshView = () => ({ day: keptDay, other: Boolean(readEnroll().freeTime), replaced: '' });

/** The picker. byFormat: with the group format it turns into one free-text field (the enrolment form); the price page keeps the slots. */
export const slotPickerHtml = ({ byFormat = true } = {}) =>
  `<div class="slots" data-slots data-by-format="${byFormat ? 1 : 0}">${inner(freshView(), readEnroll(), byFormat)}</div>`;

/**
 * Wire the picker found inside `root`. onChange runs after every change of the stored choices.
 * Returns refresh(): call it when the format changed elsewhere so the picker switches between slots and free text.
 */
export const mountSlotPicker = (root, signal, onChange = () => {}) => {
  const box = $('[data-slots]', root);
  if (!box) return () => {};
  const byFormat = box.dataset.byFormat !== '0';
  const view = freshView();

  const paint = (focus) => {
    box.innerHTML = inner(view, readEnroll(), byFormat);
    if (focus) $(focus, box)?.focus({ preventScroll: true });
  };

  const choose = (slot) => {
    const next = pickSlot(readEnroll().slots, slot);
    view.replaced = next.replaced;
    saveEnroll({ slots: next.slots, format: 0 }); // any time slot means individual lessons
    paint(`[data-slot="${slot}"]`);
    const text = [
      next.replaced && slotReplaced(next.replaced),
      next.slots.length && timePicker().chosen + next.slots.map(slotLabel).join(', '),
    ];
    if (text.some(Boolean)) say(text.filter(Boolean).join(' '));
    onChange();
  };

  box.addEventListener(
    'click',
    (e) => {
      const el = e.target.closest('button');
      if (!el || !box.contains(el)) return;
      if (el.dataset.slot) return choose(el.dataset.slot);
      if (el.dataset.day !== undefined) {
        const day = Number(el.dataset.day);
        view.day = day === view.day ? -1 : day;
        keptDay = view.day;
        view.replaced = '';
        return paint(view.day >= 0 ? `[data-day="${view.day}"]` : `[data-day="${day}"]`);
      }
      if (el.hasAttribute('data-other')) {
        view.other = !view.other;
        if (!view.other) {
          saveEnroll({ freeTime: '' });
          onChange();
        }
        paint(view.other ? '#slot-free' : '[data-other]');
      }
    },
    { signal },
  );

  box.addEventListener(
    'input',
    (e) => {
      if (!e.target.matches('[data-free]')) return;
      saveEnroll({ freeTime: e.target.value.trim() });
      onChange();
    },
    { signal },
  );

  // A text typed in the group view stays in the request, so its field must be open wherever that text is sent.
  return () => {
    view.other ||= Boolean(readEnroll().freeTime);
    paint();
  };
};
