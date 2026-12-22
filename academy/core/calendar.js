/*
 * Lessons in the calendar of a phone (iCalendar, RFC 5545). Two ways: a file with the lessons as they are now, or a
 * secret address the calendar asks again by itself, so a moved lesson moves there too.
 */
import { DAY, Fail, MINUTE, newToken, sha256 } from './lib.js';
import { classesOf } from './lessons.js';

const LESSON = 50 * MINUTE;
const WORDS = {
  ru: { lesson: 'Урок чтения', topic: 'Тема', soon: 'Урок через 30 минут' },
  kk: { lesson: 'Оқу сабағы', topic: 'Тақырып', soon: 'Сабаққа 30 минут қалды' },
};
const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
const escape = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');

/* A line is at most 75 bytes long; what is longer goes on after a line break and a space */
const encoder = new TextEncoder();
const fold = (line) => {
  if (line.length < 75 && /^[ -~]*$/.test(line)) return line;
  let out = '';
  let size = 0;
  for (const c of line) {
    const n = encoder.encode(c).length;
    if (size + n > 74) {
      out += '\r\n ';
      size = 1;
    }
    out += c;
    size += n;
  }
  return out;
};

const calendarOf = (ctx, user, lang) => {
  const w = WORDS[lang === 'kk' ? 'kk' : 'ru'];
  const since = ctx.now - 30 * DAY;
  const lessons =
    user.role === 'teacher'
      ? ctx.db.all(
          `SELECT l.*, c.meet_url, CASE c.kind WHEN 'group' THEN c.title ELSE
                    (SELECT u.name FROM students s JOIN users u ON u.id = s.user_id WHERE s.class_id = c.id LIMIT 1) END AS who
           FROM lessons l JOIN classes c ON c.id = l.class_id WHERE c.teacher_id = ? AND l.starts_at > ? AND c.archived_at IS NULL
           ORDER BY l.starts_at`,
          user.id,
          since,
        )
      : ctx.db.all(
          `SELECT l.*, c.meet_url, NULL AS who FROM lessons l JOIN classes c ON c.id = l.class_id JOIN students s ON s.class_id = c.id
           WHERE s.user_id = ? AND l.starts_at > ? AND (c.kind = 'solo' OR l.starts_at >= s.class_since) ORDER BY l.starts_at`,
          user.id,
          since,
        );
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Swadreef//Academy//RU',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Swadreef Academy',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
    ...lessons.flatMap((l) => [
      'BEGIN:VEVENT',
      `UID:${l.id}@swadreef`,
      `DTSTAMP:${stamp(ctx.now)}`,
      `SEQUENCE:${Math.floor(ctx.now / MINUTE)}`, // an imported file replaces what an older one said
      `DTSTART:${stamp(l.starts_at)}`,
      `DTEND:${stamp(l.starts_at + LESSON)}`,
      `SUMMARY:${escape(l.who ? `${w.lesson}: ${l.who}` : w.lesson)}`,
      ...(l.topic ? [`DESCRIPTION:${escape(`${w.topic}: ${l.topic}`)}`] : []),
      ...(l.meet_url ? [`LOCATION:${escape(l.meet_url)}`, `URL:${l.meet_url}`] : []),
      `STATUS:${l.status === 'cancelled' ? 'CANCELLED' : 'CONFIRMED'}`,
      ...(l.status === 'planned'
        ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(w.soon)}`, 'TRIGGER:-PT30M', 'END:VALARM']
        : []),
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
};

const make = (ctx, user) => {
  /* the lessons of the coming weeks are made when somebody looks: a calendar looks too */
  classesOf(ctx, user);
  return calendarOf(ctx, user, ctx.query.lang);
};

export const routes = [
  ['GET /calendar', (ctx) => ({ ics: make(ctx, ctx.user) })],
  [
    /* a new address; the one before stops working */
    'POST /calendar',
    (ctx) => {
      const token = newToken();
      ctx.db.run('UPDATE users SET calendar = ? WHERE id = ?', token, ctx.user.id);
      return { token };
    },
  ],
  [
    'DELETE /calendar',
    (ctx) => {
      ctx.db.run('UPDATE users SET calendar = NULL WHERE id = ?', ctx.user.id);
      return {};
    },
  ],
  [
    'GET /calendar/:token',
    async (ctx, { token }) => {
      const user = ctx.db.get('SELECT * FROM users WHERE calendar = ? AND archived_at IS NULL', token);
      if (!user) throw new Fail(404, 'not_found');
      const text = make(ctx, user);
      const bytes = encoder.encode(text);
      /* the id is what tells a calendar that nothing has changed: the time of asking is not a change */
      const said = text.replace(/^(DTSTAMP|SEQUENCE):.*\r\n/gm, '');
      return { file: { id: (await sha256(said)).slice(0, 20), name: 'swadreef.ics', type: 'text/calendar; charset=utf-8' }, bytes };
    },
    { open: true, file: true },
  ],
];
