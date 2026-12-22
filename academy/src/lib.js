/* What every screen uses: markup, dates in Astana time, the data store, navigation and short messages. */
import { h } from 'preact';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import htm from 'htm';
import { getLang, setLang, t } from '../../site/js/i18n.js';
import { api, demo } from './api.js';
import { errorText, weekdays } from './text.js';

export const html = htm.bind(h);
export { api, getLang, t, useEffect, useId, useLayoutEffect, useMemo, useRef, useState };

/* ───── icons ───── */
const PATHS = {
  home: '<path d="M4 11l8-7 8 7v8.500a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19.500z"/><path d="M9.500 21v-6h5v6"/>',
  task: '<rect x="5" y="4" width="14" height="17" rx="3"/><path d="M9 4.500V3h6v1.500M8.500 13l2.300 2.300L15.500 10.500"/>',
  cube: '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z"/><path d="M4 7.500l8 4.500 8-4.500M12 12v9"/>',
  chart: '<path d="M4 20h16M7 16v-4M12 16V6M17 16v-7"/>',
  folder: '<path d="M3.500 7a2 2 0 0 1 2-2h4l2 2.500h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
  calendar: '<rect x="4" y="5.500" width="16" height="15" rx="3"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>',
  people:
    '<circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 20c.4-3.800 3-6 6.500-6s6.100 2.200 6.500 6M16 5.300a3.500 3.500 0 0 1 0 6.400M18 14.500c2 .8 3.200 2.700 3.500 5.500"/>',
  user: '<circle cx="12" cy="8.500" r="4"/><path d="M4.500 20.500c.5-4 3.500-6.500 7.500-6.500s7 2.500 7.500 6.500"/>',
  check: '<path d="M5 12.500l4.200 4.200L19 7"/>',
  repeat: '<path d="M4 12a8 8 0 0 1 13.700-5.600L20 8.600M20 4v4.600h-4.600M20 12a8 8 0 0 1-13.700 5.600L4 15.400M4 20v-4.600h4.600"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  video: '<rect x="3" y="6" width="12" height="12" rx="3"/><path d="M15 10.500l6-3v9l-6-3z"/>',
  play: '<path d="M8 5.500v13l11-6.500z" fill="currentColor"/>',
  pause: '<path d="M8.500 5.500v13M15.500 5.500v13" stroke-width="3.200"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>',
  upload: '<path d="M12 16V4.500M7 9l5-5 5 5M4.500 16v2.500a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V16"/>',
  pdf: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  image: '<rect x="3.500" y="4.500" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.600"/><path d="M4 17l5-4 4 3 3-2 4 3"/>',
  audio: '<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10.500v3"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  edit: '<path d="M4 20l1-4.500L16 4.500a2 2 0 0 1 2.800 0l.7.700a2 2 0 0 1 0 2.800L8.500 19z"/>',
  trash: '<path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13"/>',
  flag: '<path d="M6 21V4M6 5h11l-2.500 4L17 13H6"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
  wallet: '<rect x="3.500" y="6" width="17" height="13" rx="3"/><path d="M3.500 10h17M16 14.500h1"/>',
  book: '<path d="M12 6.500C10 5 7.300 4.500 4 4.500v13c3.300 0 6 .5 8 2 2-1.500 4.700-2 8-2v-13c-3.300 0-6 .5-8 2zM12 6.500v13"/>',
  flame:
    '<path d="M12 3c.5 3-3.900 5.500-3.900 10.200A4.900 4.900 0 0 0 12.500 18c2.900 0 5-2.200 5-5 0-2-1-3.500-2-4.500-.3 1.500-1 2.300-2 2.500.5-3-.2-6-1.500-8z"/><path d="M7 21h10"/>',
  news: '<path d="M4 10v4a1.500 1.500 0 0 0 1.500 1.500H8l8 4V4.500l-8 4H5.500A1.500 1.500 0 0 0 4 10zM8 15.500V20M19 9.500a3.500 3.500 0 0 1 0 5"/>',
  award: '<circle cx="12" cy="9" r="5.500"/><path d="M8.500 13.500L7 21l5-2.500L17 21l-1.500-7.500M10 9l1.500 1.500L14.500 7.500"/>',
  print:
    '<path d="M7 9V3.500h10V9M7 17H5.500A1.500 1.500 0 0 1 4 15.500v-5A1.500 1.500 0 0 1 5.500 9h13a1.500 1.500 0 0 1 1.500 1.500v5a1.500 1.500 0 0 1-1.500 1.500H17M7 14h10v6.500H7z"/>',
  download: '<path d="M12 4.500V16M7 11.500l5 5 5-5M4.500 20h15"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',
  exit: '<path d="M14 4H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7M10.500 12H21M17 8l4 4-4 4"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  archive: '<rect x="3.500" y="4.500" width="17" height="4.500" rx="1.500"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>',
  whatsapp:
    '<path fill="currentColor" stroke="none" d="M17.472 14.382c-.297-.149-1.758-.867-2.030-.967-.273-.099-.471-.148-.670.150-.197.297-.767.966-.940 1.164-.173.199-.347.223-.644.075-.297-.150-1.255-.463-2.390-1.475-.883-.788-1.480-1.761-1.653-2.059-.173-.297-.018-.458.130-.606.134-.133.298-.347.446-.520.149-.174.198-.298.298-.497.099-.198.050-.371-.025-.520-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.500-.669-.510-.173-.008-.371-.010-.570-.010-.198 0-.520.074-.792.372-.272.297-1.040 1.016-1.040 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.200 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.360.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.570-.347m-5.421 7.403h-.004a9.870 9.870 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.860 9.860 0 01-1.510-5.260c.001-5.450 4.436-9.884 9.888-9.884 2.640 0 5.122 1.030 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.450-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.050 0C5.495 0 .160 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.890-5.335 11.893-11.893a11.821 11.821 0 00-3.480-8.413z"/>',
};
export const Icon = ({ name }) =>
  html`<svg
    class="i"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
    dangerouslySetInnerHTML=${{ __html: PATHS[name] }}
  />`;

/* ───── time ───── */
export const MINUTE = 6e4;
export const HOUR = 36e5;
export const DAY = 864e5;
const ASTANA = 5 * HOUR;
/* Shown in Astana time wherever the reader is: the offset is added by hand, because old phones still think Astana is UTC+6.
   Names are written here and not taken from the browser: Chrome does not know Kazakh months. */
const MONTHS = {
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  kk: ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'],
  /* "25 желтоқсанға дейін" */
  until: ['қаңтарға', 'ақпанға', 'наурызға', 'сәуірге', 'мамырға', 'маусымға', 'шілдеге', 'тамызға', 'қыркүйекке', 'қазанға', 'қарашаға', 'желтоқсанға'], // prettier-ignore
};
const dayMonth = (ms, names) => {
  const d = new Date(ms + ASTANA);
  return `${d.getUTCDate()}\u00a0${names[d.getUTCMonth()]}`;
};
export const dayOf = (ms) => new Date(ms + ASTANA).toISOString().slice(0, 10);
export const weekdayOf = (ms) => new Date(ms + ASTANA).getUTCDay();
/** The moment a day begins in Astana, from 'YYYY-MM-DD'. */
export const startOf = (day) => Date.parse(day + 'T00:00:00Z') - ASTANA;
export const atTime = (day, time) => Date.parse(`${day}T${time}:00Z`) - ASTANA;
export const time = (ms) => new Date(ms + ASTANA).toISOString().slice(11, 16);
export const dateShort = (ms) => dayMonth(ms, MONTHS[getLang()]);
/** With the year, for paper. */
export const dateLong = (ms) => t(`${dateShort(ms)} ${dayOf(ms).slice(0, 4)} года`, `${dayOf(ms).slice(0, 4)} жылғы ${dateShort(ms)}`);
const MONTH = {
  ru: ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'],
  kk: MONTHS.kk,
};
/** month: 'YYYY-MM' */
export const monthName = (month, year = true) => {
  const name = MONTH[getLang()][Number(month.slice(5)) - 1];
  if (!year) return name;
  return t(`${name} ${month.slice(0, 4)}`, `${month.slice(0, 4)} жылғы ${name}`);
};
export const monthShort = (month) => MONTH[getLang()][Number(month.slice(5)) - 1].slice(0, 3);
const weekdayName = (ms) => weekdays()[weekdayOf(ms)].toLowerCase();
export const dateFull = (ms) => `${weekdayName(ms)}, ${dateShort(ms)}`;
/** Days from today to a moment: 0 today, 1 tomorrow, -1 yesterday. */
export const daysTo = (ms) => Math.round((startOf(dayOf(ms)) - startOf(dayOf(clock()))) / DAY);
export const dayName = (ms) => {
  const n = daysTo(ms);
  if (n === 0) return t('сегодня', 'бүгін');
  if (n === 1) return t('завтра', 'ертең');
  if (n === -1) return t('вчера', 'кеше');
  return n > 1 && n < 7 ? weekdayName(ms) : dateShort(ms);
};
/** The same inside a sentence: "the lesson is on Saturday". */
export const onDay = (ms) => {
  const n = daysTo(ms);
  if (Math.abs(n) < 2) return dayName(ms);
  if (n < 0 || n > 6) return t(dateShort(ms), `${dateShort(ms)} күні`);
  const at = ['в воскресенье', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу'][weekdayOf(ms)];
  return t(at, `${weekdayName(ms)} күні`);
};
/** The last day of something, included. */
export const throughDay = (day) => t(`по ${dateShort(startOf(day))}`, `${dayMonth(startOf(day), MONTHS.until)} дейін`);
/** One day, or from one to another. */
export const daysText = (first, last) =>
  first === last ? dateShort(startOf(first)) : `${dateShort(startOf(first))} - ${dateShort(startOf(last))}`;
export const dueText = (day) => {
  const n = daysTo(startOf(day));
  if (n < 0) return t(`срок был ${dateShort(startOf(day))}`, `мерзімі ${dateShort(startOf(day))} болған`);
  if (n === 0) return t('до конца дня', 'бүгін кешке дейін');
  if (n === 1) return t('до завтра', 'ертеңге дейін');
  return t(`до ${dateShort(startOf(day))}`, `${dayMonth(startOf(day), MONTHS.until)} дейін`);
};
/** For a student in another time zone: the same moment on her own clock, with the day when it is another one there; or ''. */
export const localTime = (ms) => {
  const shifted = ms - new Date(ms).getTimezoneOffset() * MINUTE - ASTANA;
  if (shifted === ms) return '';
  return dayOf(shifted) === dayOf(ms) ? time(shifted) : `${dateFull(shifted)}, ${time(shifted)}`;
};
export const duration = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** Russian needs three plural forms, Kazakh one. */
export const plural = (n, one, few, many, kk) => {
  if (getLang() === 'kk') return kk;
  const a = Math.abs(n) % 100;
  const b = a % 10;
  return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many;
};
export const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
/** What was typed as a number: "20 000" is one, "20-30" is not, and the server says so. */
export const numberOf = (typed) => (typed.trim() ? Number(typed.replace(/\s/g, '')) : NaN);
export const money = (n) => new Intl.NumberFormat('ru-RU').format(n) + '\u00a0₸';
/** 80 000 as ['80', 'тыс.'], for where the whole number does not fit. */
export const compact = (n) => {
  const short = (x) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(x);
  if (n >= 1e6) return [short(n / 1e6), 'млн'];
  return n >= 1e4 ? [short(n / 1e3), t('тыс.', 'мың')] : [new Intl.NumberFormat('ru-RU').format(n), ''];
};
/** Gives her a file made here. */
export const download = (name, text, type) => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
};
export const phoneText = (d) =>
  /^7\d{10}$/.test(d) ? `+7 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}`.replace(/ /g, '\u00a0') : d && '+' + d;
export const whatsapp = (phone, message = '') => `https://wa.me/${phone}${message ? '?text=' + encodeURIComponent(message) : ''}`;

/* ───── the store: one state for the whole app, asked again after every change ───── */
let data = null; // the answer of GET /state; its role is null when nobody is signed in
let offset = 0; // the server's clock minus ours
const listeners = new Set();
const emit = () => listeners.forEach((f) => f());
export const clock = () => Date.now() + offset;
/** The state as it is now, for what happens outside of a screen. */
export const current = () => data;

/** Re-renders the component when the data, the language or the address changes. */
export const useApp = () => {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    listeners.add(f);
    return () => listeners.delete(f);
  }, []);
  return data;
};
let latest = 0;
export const refresh = async () => {
  const n = ++latest;
  const next = await api('GET', '/state');
  /* a slower, older answer must not replace a newer one */
  if (n !== latest) return;
  offset = next.now - Date.now();
  data = next;
  emit();
};
export const signedOut = () => {
  latest++;
  data = { role: null };
  emit();
};
export const changeLang = async (lang) => {
  setLang(lang);
  document.documentElement.lang = lang;
  emit();
  /* the demo's invented people speak the visitor's language, until she has changed something */
  if (DEMO && (await (await demo()).speak(lang))) await refresh().catch(() => {});
};
/** Re-renders now and then, for "in 5 minutes" texts. */
export const useTick = (ms = 30000) => {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), ms);
    return () => clearInterval(id);
  }, []);
};

/* ───── small things kept on this device: null when there is nothing. Without a storage they live as long as the page ───── */
const kept = new Map();
export const recall = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return kept.get(key) ?? null;
  }
};
export const remember = (key, value) => {
  kept.set(key, value);
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* remembered above */
  }
};

/* ───── addresses: #/page/id ───── */
export const route = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
export const go = (path, { replace = false } = {}) => {
  if (replace) {
    history.replaceState(null, '', '#/' + path);
    dispatchEvent(new HashChangeEvent('hashchange'));
  } else location.hash = '#/' + path;
};
addEventListener('hashchange', emit);

/**
 * Remembers where an element stands. Called after it has gone, the answer moves the focus to what follows it, so
 * a person with a keyboard or a screen reader stays where she was; when the screen itself has changed, to its heading.
 */
export const placeOf = (el) => {
  const path = [];
  for (let x = el; x && x !== document.body; x = x.parentElement) path.push([x.parentElement, [...x.parentElement.children].indexOf(x)]);
  return () => {
    const [box, i] = path.find(([parent]) => parent.isConnected) ?? [];
    const inside = box && box !== document.body && box.id !== 'main' && box.id !== 'app';
    const all = inside
      ? [...box.querySelectorAll('button, a[href], summary, input, textarea, select')].filter(
          (x) => !x.disabled && x.checkVisibility?.() !== false,
        )
      : [];
    /* a field would open the keyboard of a phone */
    const usable = matchMedia('(hover: hover)').matches ? all : all.filter((x) => !x.matches('input:not([type=checkbox]), textarea'));
    const start = box?.children[i];
    const next = usable.find((x) => start && (start.contains(x) || start.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING));
    (next ?? usable.at(-1) ?? document.querySelector('#main h1'))?.focus({ preventScroll: true });
  };
};
let back = null;
addEventListener('focusin', (e) => (back = placeOf(e.target)));
/* left by itself, not taken away. The event comes a moment before an element is taken away, so it is asked a moment later */
addEventListener('focusout', (e) => {
  const was = back;
  queueMicrotask(() => e.target.isConnected && back === was && (back = null));
});
new MutationObserver(() => {
  if (!back || document.activeElement !== document.body) return;
  const go = back;
  back = null;
  go();
}).observe(document.documentElement, { childList: true, subtree: true });

/* ───── short messages at the bottom of the screen ───── */
let note = null;
let noteTimer;
export const useToast = () => (useApp(), note);
/** action: { label, run }, for "undo" and "next step" buttons. */
export const toast = (text, { action = null, bad = false } = {}) => {
  note = { text, action, bad, id: Math.random() };
  emit();
  clearTimeout(noteTimer);
  noteTimer = setTimeout(hideToast, action ? 9000 : bad ? 6000 : 3500);
};
export const hideToast = () => {
  note = null;
  emit();
};

/**
 * Runs a change: sends it, asks for the new state, shows what went wrong. Resolves to the answer, or null on failure.
 * `onError` may take the error over (forms show it next to the field) by returning true.
 */
export const change = async (method, path, body, { done = '', onError = null } = {}) => {
  try {
    const out = await api(method, path, body);
    /* it is done, even if the new state cannot be had right now: it comes with the next look at the page */
    await refresh().catch(() => {});
    if (done) toast(done);
    return out;
  } catch (err) {
    if (err.code === 'signed_out') {
      signedOut();
      toast(errorText(err), { bad: true });
    } else {
      if (!onError?.(err)) toast(errorText(err), { bad: true });
      /* somebody else has changed it meanwhile: show how it is now */
      if (err.status === 404 || err.status === 409) await refresh().catch(() => {});
    }
    return null;
  }
};
/** [run, busy] for a button: a second press while the first is on its way does nothing. */
export const useBusy = (fn) => {
  const [busy, setBusy] = useState(false);
  const now = useRef(false);
  const run = async (...args) => {
    if (now.current) return;
    now.current = true;
    setBusy(true);
    try {
      return await fn(...args);
    } finally {
      now.current = false;
      setBusy(false);
    }
  };
  return [run, busy];
};
