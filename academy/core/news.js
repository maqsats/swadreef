/* Announcements: a few words from the teacher to all her students or to one group, shown until a day she chooses. */
import { date, dateOf, DAY, Fail, idOf, newId, text } from './lib.js';

/** The SQL condition "this student sees announcement n"; parameters: her id, today. */
const FOR_HER = `n.until >= ?2 AND EXISTS (SELECT 1 FROM students s WHERE s.user_id = ?1 AND s.teacher_id = n.teacher_id
  AND (n.class_id IS NULL OR n.class_id = s.class_id))`;

export const newsFor = (ctx, studentId) =>
  ctx.db
    .all(
      `SELECT n.id, n.text, n.created_at, x.seen_at FROM news n LEFT JOIN news_seen x ON x.news_id = n.id AND x.student_id = ?1
       WHERE ${FOR_HER} ORDER BY n.created_at DESC`,
      studentId,
      dateOf(ctx.now),
    )
    .map((n) => ({ id: n.id, text: n.text, created_at: n.created_at, seen: n.seen_at !== null }));

export const newsOf = (ctx) =>
  ctx.db
    .all(
      `SELECT n.*, (SELECT json_group_array(student_id) FROM news_seen WHERE news_id = n.id) AS seen
       FROM news n WHERE n.teacher_id = ? AND n.until >= ? ORDER BY n.created_at DESC`,
      ctx.user.id,
      dateOf(ctx.now),
    )
    .map((n) => ({ id: n.id, text: n.text, class_id: n.class_id, until: n.until, created_at: n.created_at, seen: JSON.parse(n.seen) }));

/** Writes an announcement and says its id. */
export const announce = (ctx, words, until, classId = null) => {
  const id = newId();
  ctx.db.run(
    'INSERT INTO news (id, teacher_id, class_id, text, until, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    id,
    ctx.user.id,
    classId,
    words,
    until,
    ctx.now,
  );
  return id;
};

export const routes = [
  [
    'POST /news',
    (ctx) => {
      const b = ctx.body;
      const words = text(b.text, 'text', { min: 1, max: 1000 });
      const until = date(b.until, 'until');
      if (until < dateOf(ctx.now)) throw new Fail(400, 'due_past', { field: 'until' });
      if (until > dateOf(ctx.now + 366 * DAY)) throw new Fail(400, 'invalid', { field: 'until' });
      const group = b.class_id
        ? ctx.db.get(
            "SELECT id FROM classes WHERE id = ? AND teacher_id = ? AND kind = 'group' AND archived_at IS NULL",
            idOf(b.class_id, 'class_id'),
            ctx.user.id,
          )
        : null;
      if (b.class_id && !group) throw new Fail(400, 'invalid', { field: 'class_id' });
      return { id: announce(ctx, words, until, group?.id) };
    },
    { role: 'teacher' },
  ],
  [
    'DELETE /news/:id',
    (ctx, { id }) => {
      if (!ctx.db.run('DELETE FROM news WHERE id = ? AND teacher_id = ?', id, ctx.user.id).changes) throw new Fail(404, 'not_found');
      return {};
    },
    { role: 'teacher' },
  ],
  [
    'POST /news/:id/seen',
    (ctx, { id }) => {
      const n = ctx.db.get(`SELECT n.id FROM news n WHERE n.id = ?3 AND ${FOR_HER}`, ctx.user.id, dateOf(ctx.now), id);
      if (!n) throw new Fail(404, 'not_found');
      ctx.db.run('INSERT OR IGNORE INTO news_seen (news_id, student_id, seen_at) VALUES (?, ?, ?)', id, ctx.user.id, ctx.now);
      return {};
    },
    { role: 'student' },
  ],
];
