/* What a month brought: lessons, attendance, payments. And certificates, which the teacher gives and the student keeps. */
import { date, DAY, dateOf, dayStart, Fail, newId, text } from './lib.js';
import { ownStudent } from './people.js';
import { balance } from './lessons.js';

/** The moment a month begins in Astana, and the next one. month: 'YYYY-MM'. */
const bounds = (month) => {
  const first = Date.parse(month + '-01T12:00:00Z');
  return [dayStart(first), dayStart(Date.parse(`${dateOf(first + 31 * DAY).slice(0, 7)}-01T12:00:00Z`))];
};
const before = (month, n) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 - n, 15)).toISOString().slice(0, 7);
};

export const routes = [
  [
    /* month=YYYY-MM. The head teacher may also ask with teacher=<id> or teacher=all */
    'GET /report',
    (ctx) => {
      const now = dateOf(ctx.now).slice(0, 7);
      const { month = now, teacher = ctx.user.id } = ctx.query;
      if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(month) || month > now) throw new Fail(400, 'invalid', { field: 'month' });
      if (teacher !== ctx.user.id && !ctx.user.admin) throw new Fail(403, 'forbidden');
      const all = teacher === 'all' ? 1 : 0;
      if (!all && !ctx.db.get("SELECT 1 FROM users WHERE id = ? AND role = 'teacher'", teacher)) throw new Fail(404, 'not_found');
      const [from, to] = bounds(month);
      const count = (sql) => new Map(ctx.db.all(sql, teacher, all, from, to).map((x) => [x.id, x]));
      const visits = count(
        `SELECT a.student_id AS id, SUM(a.status = 'here') AS here, SUM(a.status = 'missed') AS missed, SUM(a.status = 'excused') AS excused
         FROM attendance a JOIN lessons l ON l.id = a.lesson_id JOIN students s ON s.user_id = a.student_id
         WHERE (s.teacher_id = ?1 OR ?2) AND l.status = 'done' AND l.starts_at >= ?3 AND l.starts_at < ?4 GROUP BY a.student_id`,
      );
      const recordings = count(
        `SELECT a.student_id AS id, SUM(p.created_at >= ?3 AND p.created_at < ?4) AS sent, SUM(p.reviewed_at >= ?3 AND p.reviewed_at < ?4) AS reviewed
         FROM submissions p JOIN assignments a ON a.id = p.assignment_id JOIN students s ON s.user_id = a.student_id
         WHERE (s.teacher_id = ?1 OR ?2) GROUP BY a.student_id`,
      );
      const paid = new Map(
        ctx.db
          .all(
            `SELECT p.student_id AS id, SUM(p.lessons) AS lessons, SUM(p.amount) AS amount FROM packages p
             JOIN students s ON s.user_id = p.student_id WHERE (s.teacher_id = ?1 OR ?2) AND substr(p.paid_on, 1, 7) = ?3 GROUP BY p.student_id`,
            teacher,
            all,
            month,
          )
          .map((x) => [x.id, x]),
      );
      const students = ctx.db
        .all(
          `SELECT u.id, u.name, u.archived_at, t.name AS teacher FROM students s JOIN users u ON u.id = s.user_id JOIN users t ON t.id = s.teacher_id
           WHERE s.teacher_id = ?1 OR ?2 ORDER BY t.name COLLATE NOCASE, u.name COLLATE NOCASE`,
          teacher,
          all,
        )
        .map((u) => ({
          id: u.id,
          name: u.name,
          teacher: u.teacher,
          archived: u.archived_at !== null,
          here: visits.get(u.id)?.here ?? 0,
          missed: visits.get(u.id)?.missed ?? 0,
          excused: visits.get(u.id)?.excused ?? 0,
          recordings: recordings.get(u.id)?.sent ?? 0,
          reviewed: recordings.get(u.id)?.reviewed ?? 0,
          paid_lessons: paid.get(u.id)?.lessons ?? 0,
          paid: paid.get(u.id)?.amount ?? 0,
          left: balance(ctx, u.id).left,
        }))
        .filter((x) => !x.archived || x.here || x.missed || x.excused || x.recordings || x.reviewed || x.paid_lessons);
      /* a lesson everybody had excused herself from has not been held */
      const held = (since, until) =>
        ctx.db.get(
          `SELECT COUNT(*) AS n FROM lessons l JOIN classes c ON c.id = l.class_id
           WHERE (c.teacher_id = ?1 OR ?2) AND l.status = 'done' AND l.starts_at >= ?3 AND l.starts_at < ?4
             AND EXISTS (SELECT 1 FROM attendance a WHERE a.lesson_id = l.id AND a.status IN ('here', 'missed'))`,
          teacher,
          all,
          since,
          until,
        ).n;
      const income = (m) =>
        ctx.db.get(
          `SELECT COALESCE(SUM(p.amount), 0) AS n FROM packages p JOIN students s ON s.user_id = p.student_id
           WHERE (s.teacher_id = ?1 OR ?2) AND substr(p.paid_on, 1, 7) = ?3`,
          teacher,
          all,
          m,
        ).n;
      return {
        month,
        teacher,
        students,
        /* half a year, the chosen month last */
        months: [5, 4, 3, 2, 1, 0].map((n) => before(month, n)).map((m) => ({ month: m, lessons: held(...bounds(m)), income: income(m) })),
      };
    },
    { role: 'teacher' },
  ],

  /* ───── certificates ───── */
  [
    'POST /students/:id/certificates',
    (ctx, { id }) => {
      ownStudent(ctx, id);
      const issued = date(ctx.body.issued_on, 'issued_on');
      if (issued > dateOf(ctx.now)) throw new Fail(400, 'invalid', { field: 'issued_on' });
      const certificate = newId();
      ctx.db.run(
        'INSERT INTO certificates (id, student_id, teacher_id, title, note, issued_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        certificate,
        id,
        ctx.user.id,
        text(ctx.body.title, 'title', { min: 1, max: 120 }),
        text(ctx.body.note, 'note', { max: 400 }),
        issued,
        ctx.now,
      );
      return { id: certificate };
    },
    { role: 'teacher' },
  ],
  [
    'DELETE /certificates/:id',
    (ctx, { id }) => {
      if (!ctx.db.run('DELETE FROM certificates WHERE id = ? AND teacher_id = ?', id, ctx.user.id).changes)
        throw new Fail(404, 'not_found');
      return {};
    },
    { role: 'teacher' },
  ],
  [
    'GET /certificates/:id',
    (ctx, { id }) => {
      const c = ctx.db.get(
        `SELECT c.id, c.title, c.note, c.issued_on, c.student_id, u.name AS student, t.name AS teacher FROM certificates c
         JOIN users u ON u.id = c.student_id JOIN users t ON t.id = c.teacher_id WHERE c.id = ?1 AND (c.student_id = ?2 OR c.teacher_id = ?2)`,
        id,
        ctx.user.id,
      );
      if (!c) throw new Fail(404, 'not_found');
      return c;
    },
  ],
];

export const certificatesOf = (ctx, studentId) =>
  ctx.db.all('SELECT id, title, issued_on FROM certificates WHERE student_id = ? ORDER BY issued_on DESC, created_at DESC', studentId);
