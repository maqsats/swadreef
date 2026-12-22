/*
 * What a student does between lessons: her reading diary, the surahs she knows by heart, and the letter trainer.
 *
 * A day counts for the streak when she wrote down minutes, sent a recording or repeated a surah on it. Days are
 * those of Astana, like everywhere in the academy.
 */
import { date, DAY, dateOf, Fail, int, text } from './lib.js';
import { AYAHS, LETTERS } from './quran.js';
import { ownStudent } from './people.js';

/** A day can be written down later, but not weeks later. */
export const LATE = 7;
/* After each time a surah was recited well it is asked for again later and later, in days */
const PAUSES = [1, 3, 7, 14, 30, 60];
const day = (ctx, shift = 0) => dateOf(ctx.now + shift * DAY);

/** She did something for her reading today. */
export const activeToday = (ctx, studentId) =>
  ctx.db.run(
    'INSERT INTO reading (student_id, day, active) VALUES (?, ?, 1) ON CONFLICT (student_id, day) DO UPDATE SET active = 1',
    studentId,
    day(ctx),
  );

/* The longest run of days in a row, and the one that is going on: it lasts until a whole day has been missed */
const streaks = (days, today) => {
  let run = 0;
  let best = 0;
  let last = -Infinity;
  for (const d of days) {
    const n = Date.parse(d) / DAY;
    run = n === last + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    last = n;
  }
  return { streak: last >= Date.parse(today) / DAY - 1 ? run : 0, best };
};

/** The diary of one student: the last ten weeks, and her streak over all time. */
export const readingOf = (ctx, studentId) => {
  const all = ctx.db.all('SELECT day, minutes, active, note FROM reading WHERE student_id = ? ORDER BY day', studentId);
  const counted = all.filter((x) => x.minutes || x.active).map((x) => x.day);
  const from = day(ctx, -70);
  return {
    goal: ctx.db.get('SELECT goal FROM students WHERE user_id = ?', studentId).goal,
    ...streaks(counted, day(ctx)),
    total: all.reduce((n, x) => n + x.minutes, 0),
    days: all.filter((x) => x.day >= from).map((x) => ({ ...x, active: Boolean(x.active) })),
  };
};

/** heard: how many of the learned ayahs the teacher has listened to and accepted. */
export const surahsOf = (ctx, studentId) =>
  ctx.db.all('SELECT surah, ayahs, MIN(ayahs, heard) AS heard, next_on FROM surahs WHERE student_id = ? ORDER BY surah', studentId);

/* the last week can still be written down; anything else, and what is no day at all, is closed */
const openDay = (ctx, d) => {
  if (d > day(ctx) || d <= day(ctx, -LATE)) throw new Fail(409, 'day_closed');
  return date(d, 'day');
};

const surahOf = (n) => {
  if (!/^\d{1,3}$/.test(n) || !AYAHS[n - 1]) throw new Fail(404, 'not_found');
  return Number(n);
};

const known = (ctx, studentId, surah) => ctx.db.get('SELECT * FROM surahs WHERE student_id = ? AND surah = ?', studentId, surah);

/* ayahs: how many she knows from the beginning of the surah; 0 takes it off the list. heard stays when it is not given */
const learn = (ctx, studentId, surah, ayahs, heard) => {
  if (!ayahs) return ctx.db.run('DELETE FROM surahs WHERE student_id = ? AND surah = ?', studentId, surah);
  const old = known(ctx, studentId, surah);
  /* new ayahs are weak: the whole surah is repeated often again. Not after a slip that has been corrected */
  const fresh = !old || ayahs > Math.max(old.ayahs, old.heard);
  ctx.db.run(
    `INSERT INTO surahs (student_id, surah, ayahs, heard, step, next_on) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
     ON CONFLICT (student_id, surah) DO UPDATE SET ayahs = ?3, heard = ?4, step = ?5, next_on = ?6`,
    studentId,
    surah,
    ayahs,
    heard ?? old?.heard ?? 0,
    fresh ? 0 : old.step,
    fresh ? day(ctx, 1) : old.next_on,
  );
};

export const routes = [
  [
    /* so many minutes more. The app never sends a sum: it may have an old one, from another device or another day */
    'POST /reading/:day',
    (ctx, { day: d }) => {
      openDay(ctx, d);
      ctx.db.run(
        `INSERT INTO reading (student_id, day, minutes) VALUES (?1, ?2, ?3)
         ON CONFLICT (student_id, day) DO UPDATE SET minutes = MIN(720, minutes + ?3)`,
        ctx.user.id,
        d,
        int(ctx.body.minutes, 'minutes', 1, 720),
      );
      return ctx.db.get('SELECT minutes FROM reading WHERE student_id = ? AND day = ?', ctx.user.id, d);
    },
    { role: 'student' },
  ],
  [
    /* a day as she writes it down herself */
    'PUT /reading/:day',
    (ctx, { day: d }) => {
      openDay(ctx, d);
      const minutes = int(ctx.body.minutes, 'minutes', 0, 720);
      const note = text(ctx.body.note, 'note', { max: 200 });
      ctx.db.tx(() => {
        ctx.db.run(
          `INSERT INTO reading (student_id, day, minutes, note) VALUES (?1, ?2, ?3, ?4)
           ON CONFLICT (student_id, day) DO UPDATE SET minutes = ?3, note = ?4`,
          ctx.user.id,
          d,
          minutes,
          note,
        );
        ctx.db.run("DELETE FROM reading WHERE student_id = ? AND day = ? AND minutes = 0 AND active = 0 AND note = ''", ctx.user.id, d);
      });
      return {};
    },
    { role: 'student' },
  ],
  [
    'PUT /goal',
    (ctx) => {
      ctx.db.run('UPDATE students SET goal = ? WHERE user_id = ?', int(ctx.body.minutes, 'minutes', 5, 240), ctx.user.id);
      return {};
    },
    { role: 'student' },
  ],

  /* ───── by heart ───── */
  [
    'PUT /surahs/:n',
    (ctx, { n }) => {
      const surah = surahOf(n);
      learn(ctx, ctx.user.id, surah, int(ctx.body.ayahs, 'ayahs', 0, AYAHS[surah - 1]));
      return {};
    },
    { role: 'student' },
  ],
  [
    /* she has recited it to herself. well: without mistakes */
    'POST /surahs/:n/repeat',
    (ctx, { n }) => {
      const s = known(ctx, ctx.user.id, surahOf(n));
      if (!s) throw new Fail(404, 'not_found');
      if (s.next_on > day(ctx)) throw new Fail(409, 'repeated'); // on her other device
      const well = ctx.body.well !== false;
      ctx.db.tx(() => {
        ctx.db.run(
          'UPDATE surahs SET step = ?, next_on = ? WHERE student_id = ? AND surah = ?',
          well ? Math.min(s.step + 1, PAUSES.length - 1) : 0,
          day(ctx, well ? PAUSES[s.step] : 1),
          ctx.user.id,
          s.surah,
        );
        activeToday(ctx, ctx.user.id);
      });
      return {};
    },
    { role: 'student' },
  ],
  [
    /* the teacher has heard so many ayahs of a surah on the list. What the student knows beyond them stays */
    'POST /students/:id/surahs/:n/heard',
    (ctx, { id, n }) => {
      ownStudent(ctx, id);
      const surah = surahOf(n);
      const old = known(ctx, id, surah);
      if (!old) throw new Fail(404, 'not_found');
      const heard = int(ctx.body.ayahs, 'ayahs', 1, AYAHS[surah - 1]);
      learn(ctx, id, surah, Math.max(old.ayahs, heard), heard);
      return {};
    },
    { role: 'teacher' },
  ],
  [
    /* the teacher adds what she has heard and the student has not written down; 0 takes a surah off the list */
    'PUT /students/:id/surahs/:n',
    (ctx, { id, n }) => {
      ownStudent(ctx, id);
      const surah = surahOf(n);
      const ayahs = int(ctx.body.ayahs, 'ayahs', 0, AYAHS[surah - 1]);
      learn(ctx, id, surah, ayahs && Math.max(ayahs, known(ctx, id, surah)?.ayahs ?? 0), ayahs);
      return {};
    },
    { role: 'teacher' },
  ],

  /* ───── the letter trainer ───── */
  [
    /* answers: { letter: was it right }. Each letter climbs from 0 (hard) to 3 (known) and falls by one */
    'POST /trainer',
    (ctx) => {
      const { answers } = ctx.body;
      if (typeof answers !== 'object' || !answers || Array.isArray(answers)) throw new Fail(400, 'invalid', { field: 'answers' });
      const known = JSON.parse(ctx.db.get('SELECT letters FROM students WHERE user_id = ?', ctx.user.id).letters);
      for (const id of LETTERS) {
        if (typeof answers[id] !== 'boolean') continue;
        known[id] = answers[id] ? Math.min(3, (known[id] ?? 0) + 1) : Math.max(0, (known[id] ?? 0) - 1);
      }
      ctx.db.run('UPDATE students SET letters = ? WHERE user_id = ?', JSON.stringify(known), ctx.user.id);
      return {};
    },
    { role: 'student' },
  ],
];
