/*
 * Lessons and packages. A class has weekly time slots; the lessons themselves are made from them five weeks ahead,
 * so each can be moved, cancelled or finished on its own.
 *
 * A lesson takes one from the student's package when she was there or missed it without warning. The academy's rule:
 * a lesson may be moved when the student says so 24 hours before.
 */
import { dateOf, DAY, dayStart, Fail, HOUR, idOf, int, list, newId, occurrences, oneOf, text } from './lib.js';

const AHEAD = 35 * DAY;
export const NOTICE = 24 * HOUR;

const own = (ctx, id) => {
  const row = ctx.db.get(
    `SELECT l.*, c.kind, c.teacher_id, c.archived_at AS closed FROM lessons l JOIN classes c ON c.id = l.class_id WHERE l.id = ? AND c.teacher_id = ?`,
    id,
    ctx.user.id,
  );
  if (!row) throw new Fail(404, 'not_found');
  return row;
};

const taken = (ctx, classId, at, except = '') =>
  ctx.db.get("SELECT 1 FROM lessons WHERE class_id = ? AND starts_at = ? AND id <> ? AND status <> 'cancelled'", classId, at, except);

/** Makes the lessons the schedule promises, up to five weeks from now. Safe to call on every read. */
export const generate = (ctx, classRow) => {
  const to = ctx.now + AHEAD;
  if (classRow.archived_at || to - classRow.generated_to < DAY) return;
  const breaks = ctx.db.all('SELECT id, first, last FROM breaks WHERE teacher_id = ?', classRow.teacher_id);
  ctx.db.tx(() => {
    for (const at of occurrences(JSON.parse(classRow.slots), classRow.generated_to, to)) {
      if (taken(ctx, classRow.id, at)) continue; // another lesson was moved to this very time
      const day = dateOf(at);
      const off = breaks.find((b) => b.first <= day && day <= b.last)?.id ?? null;
      ctx.db.run(
        'INSERT OR IGNORE INTO lessons (id, class_id, planned_at, starts_at, status, break_id) VALUES (?, ?, ?, ?, ?, ?)',
        newId(),
        classRow.id,
        at,
        at,
        off ? 'cancelled' : 'planned',
        off,
      );
    }
    ctx.db.run('UPDATE classes SET generated_to = ? WHERE id = ?', to, classRow.id);
  });
};

/** The classes of a teacher, or the class of a student, with their lessons made. */
export const classesOf = (ctx, user) => {
  const rows =
    user.role === 'teacher'
      ? ctx.db.all('SELECT * FROM classes WHERE teacher_id = ? AND archived_at IS NULL ORDER BY title', user.id)
      : ctx.db.all('SELECT c.* FROM classes c JOIN students s ON s.class_id = c.id WHERE s.user_id = ?', user.id);
  rows.forEach((c) => generate(ctx, c));
  return rows;
};

/** A new schedule: coming lessons it no longer has go away; the ones it keeps, and those that were moved or finished, stay. */
export const reschedule = (ctx, classId, weekly) => {
  const kept = new Set(occurrences(weekly, ctx.now, ctx.now + AHEAD + DAY));
  const coming = ctx.db.all(
    `SELECT id, planned_at FROM lessons WHERE class_id = ? AND (status = 'planned' OR break_id IS NOT NULL) AND extra = 0
       AND starts_at = planned_at AND starts_at > ?`,
    classId,
    ctx.now,
  );
  for (const l of coming) if (!kept.has(l.planned_at)) ctx.db.run('DELETE FROM lessons WHERE id = ?', l.id);
  /* a class that already has its lesson today (held, moved or cancelled) starts the new time tomorrow */
  const today = dayStart(ctx.now);
  const had = ctx.db.get('SELECT 1 FROM lessons WHERE class_id = ? AND starts_at >= ? AND starts_at < ?', classId, today, today + DAY);
  ctx.db.run('UPDATE classes SET slots = ?, generated_to = ? WHERE id = ?', JSON.stringify(weekly), had ? today + DAY : ctx.now, classId);
  generate(ctx, ctx.db.get('SELECT * FROM classes WHERE id = ?', classId));
};

/** How many paid lessons a student has left, and how many the last payment was for. */
export const balance = (ctx, studentId) => {
  const { paid, last } = ctx.db.get(
    `SELECT COALESCE(SUM(lessons), 0) AS paid,
            (SELECT lessons FROM packages WHERE student_id = ?1 ORDER BY paid_on DESC, created_at DESC LIMIT 1) AS last
     FROM packages WHERE student_id = ?1`,
    studentId,
  );
  const { used } = ctx.db.get("SELECT COUNT(*) AS used FROM attendance WHERE student_id = ? AND status IN ('here', 'missed')", studentId);
  return { paid, used, left: paid - used, last: last ?? 0 };
};

const startTime = (ctx, v, field = 'starts_at') => {
  const at = int(v, field, ctx.now - 366 * DAY, ctx.now + 366 * DAY);
  return at - (at % 6e4);
};

/** Two lessons of one class cannot be at the same time. */
const free = (ctx, classId, at, except = '') => {
  if (taken(ctx, classId, at, except)) throw new Fail(409, 'lesson_exists', { field: 'starts_at' });
};

const move = (ctx, l, at) => {
  free(ctx, l.class_id, at, l.id);
  ctx.db.run("UPDATE lessons SET starts_at = ?, status = 'planned', break_id = NULL WHERE id = ?", at, l.id);
  /* "I cannot come" was about the old time */
  if (at !== l.starts_at) ctx.db.run('DELETE FROM attendance WHERE lesson_id = ?', l.id);
};

const studentLesson = (ctx, id) => {
  const row = ctx.db.get(
    `SELECT l.*, c.kind FROM lessons l JOIN classes c ON c.id = l.class_id JOIN students s ON s.class_id = l.class_id
     WHERE l.id = ? AND s.user_id = ?`,
    id,
    ctx.user.id,
  );
  if (!row) throw new Fail(404, 'not_found');
  if (row.status !== 'planned' || row.starts_at < ctx.now) throw new Fail(409, 'lesson_closed');
  return row;
};

export const routes = [
  [
    'POST /lessons',
    (ctx) => {
      const c = ctx.db.get(
        'SELECT * FROM classes WHERE id = ? AND teacher_id = ? AND archived_at IS NULL',
        idOf(ctx.body.class_id, 'class_id'),
        ctx.user.id,
      );
      if (!c) throw new Fail(404, 'not_found');
      const at = startTime(ctx, ctx.body.starts_at);
      free(ctx, c.id, at);
      /* planned_at only has to be unique in the class: step aside from a cancelled lesson at the same time */
      let planned = at;
      while (ctx.db.get('SELECT 1 FROM lessons WHERE class_id = ? AND planned_at = ?', c.id, planned)) planned++;
      const id = newId();
      ctx.db.run('INSERT INTO lessons (id, class_id, planned_at, starts_at, extra) VALUES (?, ?, ?, ?, 1)', id, c.id, planned, at);
      return { id };
    },
    { role: 'teacher' },
  ],
  [
    'PATCH /lessons/:id',
    (ctx, { id }) => {
      const l = own(ctx, id);
      if (l.status === 'done') throw new Fail(409, 'lesson_closed');
      const { starts_at, status } = ctx.body;
      /* what is left of a class that is over can be marked or cancelled, not planned again */
      if (l.closed && (starts_at !== undefined || status === 'planned')) throw new Fail(409, 'lesson_closed');
      ctx.db.tx(() => {
        if (starts_at !== undefined) move(ctx, l, startTime(ctx, starts_at));
        if (status === 'planned') free(ctx, l.class_id, starts_at === undefined ? l.starts_at : startTime(ctx, starts_at), id);
        if (status !== undefined)
          ctx.db.run('UPDATE lessons SET status = ?, break_id = NULL WHERE id = ?', oneOf(status, 'status', ['planned', 'cancelled']), id);
        if (ctx.body.topic !== undefined)
          ctx.db.run('UPDATE lessons SET topic = ? WHERE id = ?', text(ctx.body.topic, 'topic', { max: 300 }), id);
      });
      return {};
    },
    { role: 'teacher' },
  ],
  [
    /* the lesson took place: what it was about and who was there */
    'POST /lessons/:id/finish',
    (ctx, { id }) => {
      const l = own(ctx, id);
      if (l.status === 'cancelled') throw new Fail(409, 'lesson_closed');
      if (l.starts_at > ctx.now + HOUR) throw new Fail(409, 'lesson_ahead');
      const topic = text(ctx.body.topic, 'topic', { max: 300 });
      const people = list(ctx.body.people, 'people', { min: 1, max: 100 }, (p) => ({
        id: idOf(p?.id, 'people'),
        status: oneOf(p?.status, 'people', ['here', 'missed', 'excused']),
      }));
      ctx.db.tx(() => {
        for (const p of people) {
          const known = ctx.db.get(
            `SELECT 1 FROM students WHERE user_id = ?1 AND teacher_id = ?2
               AND (class_id = ?3 OR EXISTS (SELECT 1 FROM attendance WHERE lesson_id = ?4 AND student_id = ?1))`,
            p.id,
            ctx.user.id,
            l.class_id,
            id,
          );
          if (!known) throw new Fail(400, 'invalid', { field: 'people' });
          ctx.db.run(
            `INSERT INTO attendance (lesson_id, student_id, status) VALUES (?1, ?2, ?3)
             ON CONFLICT (lesson_id, student_id) DO UPDATE SET status = ?3`,
            id,
            p.id,
            p.status,
          );
        }
        ctx.db.run("UPDATE lessons SET status = 'done', topic = ? WHERE id = ?", topic, id);
      });
      return {};
    },
    { role: 'teacher' },
  ],
  [
    'POST /lessons/:id/reopen',
    (ctx, { id }) => {
      const l = own(ctx, id);
      ctx.db.tx(() => {
        ctx.db.run('UPDATE attendance SET status = NULL WHERE lesson_id = ?', id);
        /* those who have left the class since stay on the list of this lesson */
        ctx.db.run(
          `DELETE FROM attendance WHERE lesson_id = ? AND away_at IS NULL AND student_id IN
             (SELECT s.user_id FROM students s JOIN users u ON u.id = s.user_id WHERE s.class_id = ? AND u.archived_at IS NULL)`,
          id,
          l.class_id,
        );
        ctx.db.run("UPDATE lessons SET status = 'planned' WHERE id = ?", id);
      });
      return {};
    },
    { role: 'teacher' },
  ],
  [
    'PUT /lessons/:id/away',
    (ctx, { id }) => {
      const l = studentLesson(ctx, id);
      const note = text(ctx.body.note, 'note', { max: 300 });
      /* other times that suit her: only for individual lessons, a group does not move for one */
      const wishes = [
        ...new Set(list(ctx.body.wishes ?? [], 'wishes', { max: l.kind === 'solo' ? 3 : 0 }, (at) => startTime(ctx, at, 'wishes'))),
      ];
      if (wishes.some((at) => at < ctx.now + HOUR || at > ctx.now + AHEAD || at === l.starts_at))
        throw new Fail(400, 'invalid', { field: 'wishes' });
      if (ctx.body.away === false) ctx.db.run('DELETE FROM attendance WHERE lesson_id = ? AND student_id = ?', id, ctx.user.id);
      else
        ctx.db.run(
          `INSERT INTO attendance (lesson_id, student_id, away_at, away_note, wishes) VALUES (?1, ?2, ?3, ?4, ?5)
           ON CONFLICT (lesson_id, student_id) DO UPDATE SET away_note = ?4, wishes = ?5, refused_at = NULL, away_at = COALESCE(away_at, ?3)`,
          id,
          ctx.user.id,
          ctx.now,
          note,
          JSON.stringify(wishes.sort((a, b) => a - b)),
        );
      return {};
    },
    { role: 'student' },
  ],
  [
    /* the lesson moves to a time she has asked for. Not a plain move: she may have taken it back meanwhile */
    'POST /lessons/:id/accept',
    (ctx, { id }) => {
      const l = own(ctx, id);
      if (l.status !== 'planned' || l.closed) throw new Fail(409, 'lesson_closed');
      const at = startTime(ctx, ctx.body.starts_at);
      const asked = ctx.db.all('SELECT wishes FROM attendance WHERE lesson_id = ?', id).flatMap((a) => JSON.parse(a.wishes));
      if (!asked.includes(at)) throw new Fail(409, 'wish_changed');
      if (at < ctx.now) throw new Fail(409, 'wish_past');
      ctx.db.tx(() => move(ctx, l, at));
      return {};
    },
    { role: 'teacher' },
  ],
  [
    /* none of the times she asked for suits the teacher: she is told, and can ask for others */
    'POST /lessons/:id/refuse',
    (ctx, { id }) => {
      const l = own(ctx, id);
      if (l.status !== 'planned') throw new Fail(409, 'lesson_closed');
      /* the times the teacher has seen: she must not refuse new ones without knowing */
      const seen = JSON.stringify(list(ctx.body.wishes, 'wishes', { max: 3 }));
      const { changes } = ctx.db.run(
        "UPDATE attendance SET wishes = '[]', refused_at = ? WHERE lesson_id = ? AND wishes = ? AND wishes <> '[]'",
        ctx.now,
        id,
        seen,
      );
      if (!changes) throw new Fail(409, 'wish_changed');
      return {};
    },
    { role: 'teacher' },
  ],
];
