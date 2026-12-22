/*
 * What the app shows: one answer with everything a person's screens need, asked again after every change.
 * A teacher sees only her own students; a student sees only herself.
 */
import { DAY, dateOf, groupBy } from './lib.js';
import { balance, classesOf } from './lessons.js';
import { MATERIAL_VISIBLE } from './homework.js';
import { breaksOf } from './breaks.js';
import { newsFor, newsOf } from './news.js';
import { ownStudent } from './people.js';
import { readingOf, surahsOf } from './reading.js';
import { certificatesOf } from './report.js';

const PAST = 62 * DAY; // this month and the whole of the one before
const json = JSON.parse;
const me = (ctx) => ({
  id: ctx.user.id,
  name: ctx.user.name,
  login: ctx.user.login,
  admin: Boolean(ctx.user.admin),
  calendar: ctx.user.calendar,
});

const materialsOf = (rows) =>
  rows.map((m) => ({ id: m.id, title: m.title, url: m.url, file_id: m.file_id, type: m.type, size: m.size, created_at: m.created_at }));

/** One student's tasks with every recording and review, newest first. */
const assignments = (ctx, studentId, since) => {
  const rows = ctx.db.all(
    `SELECT a.*, h.title, h.steps, h.audio, h.materials FROM assignments a JOIN homework h ON h.id = a.homework_id
     WHERE a.student_id = ? AND (a.status <> 'done' OR a.created_at > ?) ORDER BY a.created_at DESC, a.due DESC`,
    studentId,
    since,
  );
  const subs = ctx.db.all(
    `SELECT s.* FROM submissions s JOIN assignments a ON a.id = s.assignment_id WHERE a.student_id = ? ORDER BY s.created_at DESC`,
    studentId,
  );
  return rows.map((a) => ({
    id: a.id,
    title: a.title,
    steps: json(a.steps),
    ticks: json(a.ticks),
    audio: Boolean(a.audio),
    due: a.due,
    status: a.status,
    created_at: a.created_at,
    done_at: a.done_at,
    material_ids: json(a.materials),
    recordings: subs
      .filter((s) => s.assignment_id === a.id)
      .map((s) => ({
        id: s.id,
        file_id: s.file_id,
        seconds: s.seconds,
        note: s.note,
        created_at: s.created_at,
        reviewed_at: s.reviewed_at,
        seen: Boolean(s.seen_at),
        review: s.review ? json(s.review) : null,
      })),
  }));
};

const studentLessons = (ctx, studentId, classId, since) =>
  ctx.db
    .all(
      `SELECT l.*, a.status AS mine, a.away_at, a.away_note, a.wishes, a.refused_at FROM lessons l JOIN classes c ON c.id = l.class_id
       LEFT JOIN attendance a ON a.lesson_id = l.id AND a.student_id = ?1
       WHERE ((l.class_id = ?2 AND l.status <> 'done' AND (c.kind = 'solo' OR l.starts_at >= ?4)) OR a.status IS NOT NULL) AND l.starts_at > ?3
       ORDER BY l.starts_at`,
      studentId,
      classId,
      ctx.now - PAST,
      since,
    )
    .map((l) => ({
      id: l.id,
      starts_at: l.starts_at,
      moved: l.starts_at !== l.planned_at && !l.extra,
      status: l.status,
      holiday: l.break_id !== null,
      topic: l.topic,
      mine: l.mine,
      away: l.away_at !== null,
      away_at: l.away_at,
      away_note: l.away_note,
      wishes: json(l.wishes ?? '[]'),
      refused: l.refused_at !== null,
    }));

const studentState = (ctx) => {
  const id = ctx.user.id;
  const s = ctx.db.get('SELECT * FROM students WHERE user_id = ?', id);
  const [c] = classesOf(ctx, ctx.user);
  return {
    role: 'student',
    now: ctx.now,
    me: { ...me(ctx), program: s.program },
    teacher: ctx.db.get('SELECT name, phone FROM users WHERE id = ?', s.teacher_id),
    class: { kind: c.kind, title: c.title, meet_url: c.meet_url, slots: json(c.slots) },
    lessons: studentLessons(ctx, id, s.class_id, s.class_since),
    balance: balance(ctx, id),
    passport: json(s.passport),
    letters: json(s.letters),
    reading: readingOf(ctx, id),
    surahs: surahsOf(ctx, id),
    news: newsFor(ctx, id),
    breaks: breaksOf(ctx, s.teacher_id),
    certificates: certificatesOf(ctx, id),
    assignments: assignments(ctx, id, ctx.now - 180 * DAY),
    materials: materialsOf(
      ctx.db.all(
        `SELECT m.*, f.type, f.size FROM materials m LEFT JOIN files f ON f.id = m.file_id WHERE ${MATERIAL_VISIBLE} ORDER BY m.created_at DESC`,
        id,
        s.teacher_id,
      ),
    ),
  };
};

const teacherState = (ctx) => {
  const id = ctx.user.id;
  const classes = classesOf(ctx, ctx.user);
  const students = ctx.db.all(
    `SELECT u.id, u.name, u.phone, u.password IS NOT NULL AS joined, u.archived_at, s.class_id, s.class_since, s.program, s.passport,
            i.expires_at AS invited_until,
            (SELECT COUNT(*) FROM assignments a WHERE a.student_id = u.id AND a.status IN ('new', 'redo')) AS todo
     FROM students s JOIN users u ON u.id = s.user_id LEFT JOIN invites i ON i.user_id = u.id
     WHERE s.teacher_id = ? ORDER BY u.name COLLATE NOCASE`,
    id,
  );
  const people = groupBy(
    ctx.db.all(
      `SELECT a.* FROM attendance a JOIN lessons l ON l.id = a.lesson_id JOIN classes c ON c.id = l.class_id
       WHERE c.teacher_id = ? AND l.starts_at > ?`,
      id,
      ctx.now - PAST,
    ),
    (a) => a.lesson_id,
  );
  return {
    role: 'teacher',
    now: ctx.now,
    me: { ...me(ctx), phone: ctx.user.phone },
    students: students.map((s) => ({
      id: s.id,
      name: s.name,
      phone: s.phone,
      program: s.program,
      class_id: s.class_id,
      class_since: s.class_since,
      joined: Boolean(s.joined),
      invited: Boolean(s.invited_until > ctx.now),
      archived: Boolean(s.archived_at),
      passport: json(s.passport),
      balance: balance(ctx, s.id),
      todo: s.todo,
    })),
    classes: classes.map((c) => ({ id: c.id, kind: c.kind, title: c.title, meet_url: c.meet_url, slots: json(c.slots) })),
    lessons: ctx.db
      .all(
        `SELECT l.*, c.kind, c.title FROM lessons l JOIN classes c ON c.id = l.class_id
         WHERE c.teacher_id = ?1 AND l.starts_at > ?2
           AND (l.status = 'done' OR c.archived_at IS NULL
                /* the class is over, but this lesson still waits for its mark */
                OR (l.status = 'planned' AND l.starts_at <= ?3 AND EXISTS (SELECT 1 FROM attendance WHERE lesson_id = l.id)))
         ORDER BY l.starts_at`,
        id,
        ctx.now - PAST,
        ctx.now,
      )
      .map((l) => ({
        id: l.id,
        class_id: l.class_id,
        group: l.kind === 'group' ? l.title : null,
        starts_at: l.starts_at,
        planned_at: l.extra ? null : l.planned_at,
        status: l.status,
        holiday: l.break_id !== null,
        topic: l.topic,
        people: (people.get(l.id) ?? []).map((a) => ({
          id: a.student_id,
          status: a.status,
          away_at: a.away_at,
          away_note: a.away_note,
          wishes: json(a.wishes),
          refused: a.refused_at !== null,
        })),
      })),
    queue: ctx.db
      .all(
        `SELECT s.*, a.student_id, a.due, h.title, h.steps,
                (SELECT COUNT(*) FROM submissions p WHERE p.assignment_id = a.id AND p.reviewed_at IS NOT NULL) AS earlier,
                (SELECT p.review FROM submissions p WHERE p.assignment_id = a.id AND p.reviewed_at IS NOT NULL
                 ORDER BY p.reviewed_at DESC LIMIT 1) AS previous
         FROM submissions s JOIN assignments a ON a.id = s.assignment_id JOIN homework h ON h.id = a.homework_id
         JOIN users u ON u.id = a.student_id
         WHERE h.teacher_id = ? AND s.reviewed_at IS NULL AND u.archived_at IS NULL ORDER BY s.created_at`,
        id,
      )
      .map((s) => ({
        id: s.id,
        student_id: s.student_id,
        title: s.title,
        steps: json(s.steps),
        due: s.due,
        file_id: s.file_id,
        seconds: s.seconds,
        note: s.note,
        created_at: s.created_at,
        attempt: s.earlier + 1,
        previous: s.previous ? json(s.previous) : null,
        draft: s.draft ? json(s.draft) : null,
      })),
    open: ctx.db.all(
      `SELECT a.id, a.homework_id, a.student_id, a.due, a.status, a.created_at, h.title, h.audio
       FROM assignments a JOIN homework h ON h.id = a.homework_id JOIN users u ON u.id = a.student_id
       WHERE h.teacher_id = ? AND a.status <> 'done' AND u.archived_at IS NULL ORDER BY a.due, a.created_at`,
      id,
    ),
    news: newsOf(ctx),
    breaks: breaksOf(ctx, id),
    /* earlier tasks, to give again without typing */
    recent: ctx.db
      .all(
        `SELECT id, title, steps, audio, materials, MAX(created_at) AS created_at FROM homework WHERE teacher_id = ?
         GROUP BY title, steps ORDER BY created_at DESC LIMIT 40`,
        id,
      )
      .map((h) => ({ id: h.id, title: h.title, steps: json(h.steps), audio: Boolean(h.audio), material_ids: json(h.materials) })),
    materials: ctx.db
      .all(
        `SELECT m.*, f.type, f.size, (SELECT json_group_array(student_id) FROM material_students WHERE material_id = m.id) AS chosen
         FROM materials m LEFT JOIN files f ON f.id = m.file_id WHERE m.teacher_id = ? ORDER BY m.created_at DESC`,
        id,
      )
      .map((m) => ({ ...materialsOf([m])[0], student_ids: m.everyone ? null : json(m.chosen) })),
    teachers: ctx.user.admin
      ? ctx.db
          .all(
            `SELECT u.id, u.name, u.phone, u.password IS NOT NULL AS joined, u.archived_at IS NOT NULL AS archived,
                    (SELECT COUNT(*) FROM students s JOIN users x ON x.id = s.user_id WHERE s.teacher_id = u.id AND x.archived_at IS NULL) AS students
             FROM users u WHERE u.role = 'teacher' ORDER BY u.created_at`,
          )
          .map((t) => ({ ...t, joined: Boolean(t.joined), archived: Boolean(t.archived) }))
      : null,
  };
};

export const routes = [
  [
    'GET /state',
    (ctx) => {
      if (!ctx.user) return { role: null, now: ctx.now }; // not an error: this is how the app learns that it has to ask who is there
      return ctx.user.role === 'teacher' ? teacherState(ctx) : studentState(ctx);
    },
    { open: true },
  ],
  [
    /* one student's page: what is too much to send for everybody at once */
    'GET /students/:id',
    (ctx, { id }) => {
      const s = ownStudent(ctx, id);
      return {
        id,
        note: s.note,
        since: dateOf(s.created_at),
        login: s.login,
        assignments: assignments(ctx, id, 0),
        lessons: studentLessons(ctx, id, s.class_id, s.class_since),
        reading: readingOf(ctx, id),
        surahs: surahsOf(ctx, id),
        letters: json(s.letters),
        certificates: certificatesOf(ctx, id),
        packages: ctx.db.all(
          'SELECT id, lessons, amount, paid_on FROM packages WHERE student_id = ? ORDER BY paid_on DESC, created_at DESC',
          id,
        ),
      };
    },
    { role: 'teacher' },
  ],
];
