/* Small shared pieces of the core: errors, ids, checks of what the client sent, and time in Astana. */

/** A refusal the client can show. `code` is translated in src/text.js. */
export class Fail extends Error {
  constructor(status, code, extra) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

/* ───── ids and tokens ───── */
const ALPHABET = '0123456789abcdefghijkmnpqrstuvwxyz'; // 34 characters: no l and no o, which are easy to misread
const random = (n) => {
  let out = '';
  while (out.length < n)
    for (const b of crypto.getRandomValues(new Uint8Array(n * 2))) if (b < 238 && out.length < n) out += ALPHABET[b % 34];
  return out;
};
export const newId = () => random(14); // 71 bits
export const newToken = () => random(32); // 162 bits: opens an account, so it has to be beyond guessing
export const sha256 = async (text) => {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
};

/** Map.groupBy, which iPhones have only since iOS 17.4. */
export const groupBy = (list, key) => {
  const out = new Map();
  for (const x of list) {
    const k = key(x);
    if (out.has(k)) out.get(k).push(x);
    else out.set(k, [x]);
  }
  return out;
};

/* ───── checks ───── */
const bad = (field) => new Fail(400, 'invalid', { field });

export const text = (v, field, { min = 0, max = 200 } = {}) => {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string') throw bad(field);
  const s = v.replace(/\r\n/g, '\n').trim();
  if (s.length < min) throw bad(field);
  if (s.length > max) throw new Fail(400, 'invalid', { field, max });
  return s;
};
export const int = (v, field, min, max) => {
  if (!Number.isInteger(v) || v < min || v > max) throw bad(field);
  return v;
};
export const oneOf = (v, field, list) => {
  if (!list.includes(v)) throw bad(field);
  return v;
};
export const list = (v, field, { min = 0, max = 200 } = {}, check = (x) => x) => {
  if (!Array.isArray(v) || v.length < min || v.length > max) throw bad(field);
  return v.map(check);
};
export const idOf = (v, field) => text(v, field, { min: 1, max: 40 });
export const ids = (v, field, limits) => [...new Set(list(v, field, limits, (x) => idOf(x, field)))];
export const link = (v, field) => {
  const s = text(v, field, { max: 500 });
  if (!s) return '';
  let url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s);
  } catch {
    throw bad(field);
  }
  if (url.protocol !== 'https:' || !url.hostname.includes('.')) throw bad(field);
  return url.href;
};
export const date = (v, field) => {
  if (typeof v !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(v)) throw bad(field);
  const d = new Date(v + 'T00:00:00Z');
  if (Number.isNaN(+d) || d.toISOString().slice(0, 10) !== v) throw bad(field);
  return v;
};
export const slots = (v, field) => {
  const out = list(v, field, { max: 14 }, (s) => {
    if (!Array.isArray(s) || s.length !== 2 || typeof s[1] !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(s[1])) throw bad(field);
    return [int(s[0], field, 0, 6), s[1]];
  });
  if (new Set(out.map(String)).size !== out.length) throw bad(field);
  return out;
};

/** A phone as digits with the country code (8 707... and 707... become 7707...), or '' when it is not a phone. */
export const phoneDigits = (v) => {
  const s = String(v ?? '').trim();
  const d = s.replace(/\D/g, '');
  /* "+8 707..." is a slip of the hand: no country has the code 87 */
  if (/^87\d{9}$/.test(d)) return '7' + d.slice(1);
  /* a plus means the country code is there: a number from abroad stays as it is */
  if (s.startsWith('+')) return d.length >= 9 && d.length <= 15 ? d : '';
  if (d.length === 10) return '7' + d;
  if (d.length === 11 && d[0] === '8') return '7' + d.slice(1);
  return d.length >= 11 && d.length <= 15 ? d : '';
};
export const phone = (v, field) => {
  const s = text(v, field, { max: 40 });
  if (!s) return '';
  const d = /^[\d\s()+.-]+$/.test(s) ? phoneDigits(s) : '';
  if (!d) throw bad(field);
  return d;
};
/** What people sign in with: a phone in any spelling, or an email. */
export const login = (v) => {
  const s = text(v, 'login', { max: 120 }).toLowerCase();
  if (s.includes('@')) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : '';
  return /^[\d\s()+.-]+$/.test(s) ? phoneDigits(s) : '';
};

/* ───── time: the academy lives in Astana, UTC+5 all year ───── */
export const MINUTE = 6e4;
export const HOUR = 36e5;
export const DAY = 864e5;
const ASTANA = 5 * HOUR;
/** 'YYYY-MM-DD' of a moment, in Astana. */
export const dateOf = (ms) => new Date(ms + ASTANA).toISOString().slice(0, 10);

/** The moment the day of `ms` began in Astana. */
export const dayStart = (ms) => Math.floor((ms + ASTANA) / DAY) * DAY - ASTANA;

/** Every start time the weekly slots give in [from, to). */
export const occurrences = (weekly, from, to) => {
  const out = [];
  for (let day = Math.floor((from + ASTANA) / DAY); day * DAY - ASTANA < to; day++) {
    const weekday = new Date(day * DAY).getUTCDay();
    for (const [d, time] of weekly) {
      if (d !== weekday) continue;
      const [h, m] = time.split(':').map(Number);
      const at = day * DAY - ASTANA + h * HOUR + m * MINUTE;
      if (at >= from && at < to) out.push(at);
    }
  }
  return out.sort((a, b) => a - b);
};

/* ───── files ───── */
const ascii = (b, from, to) => String.fromCharCode(...b.subarray(from, to));
/** The type of a file from its first bytes. The type the browser claims is not trusted. */
export const sniff = (b) => {
  const at = (i, ...bytes) => bytes.every((x, n) => b[i + n] === x);
  if (ascii(b, 0, 5) === '%PDF-') return 'application/pdf';
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return 'image/webp';
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WAVE') return 'audio/wav';
  if (ascii(b, 0, 4) === 'OggS') return 'audio/ogg';
  if (at(0, 0x1a, 0x45, 0xdf, 0xa3)) return 'audio/webm';
  if (ascii(b, 4, 8) === 'ftyp') return /^(hei|hev|mif|avi)/.test(ascii(b, 8, 12)) ? null : 'audio/mp4';
  if (ascii(b, 0, 3) === 'ID3') return 'audio/mpeg';
  if (b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return 'audio/aac';
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return 'audio/mpeg';
  return null;
};
