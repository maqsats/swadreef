/*
 * School breaks: from one day to another there are no lessons. The lessons already made are cancelled together, those the
 * schedule makes later are made cancelled (see generate in lessons.js), and her students read an announcement about it.
 */
import { date, dateOf, DAY, dayStart, Fail, newId, text } from './lib.js';
import { classesOf } from './lessons.js';
import { announce } from './news.js';

export const breaksOf = (ctx, teacherId) =>
  ctx.db.all('SELECT id, first, last FROM breaks WHERE teacher_id = ? AND last >= ? ORDER BY first', teacherId, dateOf(ctx.now));

const startOf = (day) => dayStart(Date.parse(day + 'T12:00:00Z'));

export const routes = [
  [
    'POST /breaks',
    (ctx) => {
      const first = date(ctx.body.first, 'first');
      const last = date(ctx.body.last, 'last');
      const words = text(ctx.body.text, 'text', { max: 1000 });
      if (first < dateOf(ctx.now)) throw new Fail(400, 'due_past', { field: 'first' });
      const from = startOf(first);
      const to = startOf(last) + DAY;
      if (to <= from || to - from > 100 * DAY || to > ctx.now + 366 * DAY) throw new Fail(400, 'invalid', { field: 'last' });
      if (ctx.db.get('SELECT 1 FROM breaks WHERE teacher_id = ? AND first <= ? AND last >= ?', ctx.user.id, last, first))
        throw new Fail(409, 'break_exists', { field: 'first' });
      classesOf(ctx, ctx.user);
      const id = newId();
      return ctx.db.tx(() => {
        const news = words ? announce(ctx, words, last) : null;
        ctx.db.run(
          'INSERT INTO breaks (id, teacher_id, first, last, news_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          id,
          ctx.user.id,
          first,
          last,
          news,
          ctx.now,
        );
        const { changes } = ctx.db.run(
          `UPDATE lessons SET status = 'cancelled', break_id = ? WHERE status = 'planned' AND starts_at >= ? AND starts_at < ?
             AND class_id IN (SELECT id FROM classes WHERE teacher_id = ? AND archived_at IS NULL)`,
          id,
          Math.max(from, ctx.now),
          to,
          ctx.user.id,
        );
        return { id, cancelled: Number(changes) };
      });
    },
    { role: 'teacher' },
  ],
  [
    /* the break is over earlier, or was a mistake: what it cancelled takes place again */
    'DELETE /breaks/:id',
    (ctx, { id }) => {
      const b = ctx.db.get('SELECT * FROM breaks WHERE id = ? AND teacher_id = ?', id, ctx.user.id);
      if (!b) throw new Fail(404, 'not_found');
      return ctx.db.tx(() => {
        /* not where another lesson of the class has taken the time since */
        const { changes } = ctx.db.run(
          `UPDATE lessons SET status = 'planned' WHERE break_id = ? AND status = 'cancelled' AND starts_at > ?
             AND class_id IN (SELECT id FROM classes WHERE archived_at IS NULL) AND NOT EXISTS
             (SELECT 1 FROM lessons o WHERE o.class_id = lessons.class_id AND o.starts_at = lessons.starts_at AND o.status <> 'cancelled')`,
          id,
          ctx.now,
        );
        ctx.db.run('UPDATE lessons SET break_id = NULL WHERE break_id = ?', id);
        ctx.db.run('DELETE FROM breaks WHERE id = ?', id);
        if (b.news_id) ctx.db.run('DELETE FROM news WHERE id = ?', b.news_id);
        return { returned: Number(changes) };
      });
    },
    { role: 'teacher' },
  ],
];
