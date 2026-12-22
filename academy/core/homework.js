/*
 * Homework, recordings and their reviews, materials and files.
 *
 * An assignment goes new -> sent -> done, or back through redo when the teacher asks to read it once more.
 * A task without a recording goes straight to done when the student finishes it.
 */
import { date, dateOf, Fail, idOf, ids, int, link, list, newId, oneOf, sniff, text } from './lib.js';
import { activeToday } from './reading.js';

/* What the teacher can mark in a recording. Wordings are in src/text.js. */
export const MARKS = ['madd', 'ghunna', 'qalqala', 'letters', 'stops'];
export const MAX_FILE = 25 * 1024 * 1024;

const myStudents = (ctx, v, field) => {
  const chosen = ids(v, field, { min: 1, max: 200 });
  const known = new Set(
    ctx.db
      .all(
        'SELECT s.user_id FROM students s JOIN users u ON u.id = s.user_id WHERE s.teacher_id = ? AND u.archived_at IS NULL',
        ctx.user.id,
      )
      .map((r) => r.user_id),
  );
  if (chosen.some((id) => !known.has(id))) throw new Fail(400, 'invalid', { field });
  return chosen;
};

const myAssignment = (ctx, id) => {
  const row = ctx.db.get(
    `SELECT a.*, h.steps, h.audio FROM assignments a JOIN homework h ON h.id = a.homework_id WHERE a.id = ? AND a.student_id = ?`,
    id,
    ctx.user.id,
  );
  if (!row) throw new Fail(404, 'not_found');
  return row;
};
const ownAssignment = (ctx, id) => {
  const row = ctx.db.get(
    'SELECT a.* FROM assignments a JOIN homework h ON h.id = a.homework_id WHERE a.id = ? AND h.teacher_id = ?',
    id,
    ctx.user.id,
  );
  if (!row) throw new Fail(404, 'not_found');
  return row;
};
/**
 * A recording that waits for this teacher's review. She sends which file she has listened to: the student may have
 * replaced it a moment ago, and a review of the old one would be about something else.
 */
const waiting = (ctx, id) => {
  const row = ctx.db.get(
    `SELECT s.*, a.status FROM submissions s JOIN assignments a ON a.id = s.assignment_id JOIN homework h ON h.id = a.homework_id
     WHERE s.id = ? AND h.teacher_id = ?`,
    id,
    ctx.user.id,
  );
  if (!row) throw new Fail(404, 'not_found');
  if (row.reviewed_at) throw new Fail(409, 'reviewed');
  if (ctx.body.file_id !== undefined && ctx.body.file_id !== row.file_id) throw new Fail(409, 'recording_replaced');
  return row;
};

/** A file this person has just uploaded, of the kind that is needed here. */
const ownFile = (ctx, id, field, kind = /./) => {
  const f = ctx.db.get('SELECT * FROM files WHERE id = ? AND owner_id = ?', idOf(id, field), ctx.user.id);
  if (!f || !kind.test(f.type)) throw new Fail(400, 'invalid', { field });
  return f.id;
};

/** The day a task is due. A new one cannot be over already. */
const dueDay = (ctx, v) => {
  const day = date(v, 'due');
  if (day < dateOf(ctx.now)) throw new Fail(400, 'due_past', { field: 'due' });
  return day;
};

const review = (ctx, b) => {
  const marks = {};
  for (const [k, v] of Object.entries(b.marks ?? {})) if (v !== null) marks[oneOf(k, 'marks', MARKS)] = oneOf(v, 'marks', ['ok', 'again']);
  const moments = list(b.moments ?? [], 'moments', { max: 60 }, (m) => ({
    at: int(m?.at, 'moments', 0, 7200),
    mark: m?.mark ? oneOf(m.mark, 'moments', MARKS) : null,
    text: text(m?.text, 'moments', { max: 300 }),
  })).sort((x, y) => x.at - y.at);
  const voice = b.voice
    ? { file_id: ownFile(ctx, b.voice.file_id, 'voice', /^audio\//), seconds: int(b.voice.seconds, 'voice', 0, 1800) }
    : null;
  return { marks, moments, comment: text(b.comment, 'comment', { max: 3000 }), voice };
};

export const routes = [
  /* ───── tasks ───── */
  [
    'POST /homework',
    (ctx) => {
      const b = ctx.body;
      const students = myStudents(ctx, b.student_ids, 'student_ids');
      const materials = ids(b.material_ids ?? [], 'material_ids', { max: 30 });
      for (const m of materials)
        if (!ctx.db.get('SELECT 1 FROM materials WHERE id = ? AND teacher_id = ?', m, ctx.user.id))
          throw new Fail(400, 'invalid', { field: 'material_ids' });
      const title = text(b.title, 'title', { min: 1, max: 200 });
      const steps = list(b.steps ?? [], 'steps', { max: 20 }, (s) => text(s, 'steps', { min: 1, max: 300 }));
      const due = dueDay(ctx, b.due);
      const id = newId();
      ctx.db.tx(() => {
        ctx.db.run(
          'INSERT INTO homework (id, teacher_id, title, steps, audio, materials, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          id,
          ctx.user.id,
          title,
          JSON.stringify(steps),
          b.audio === false ? 0 : 1,
          JSON.stringify(materials),
          ctx.now,
        );
        for (const s of students)
          ctx.db.run(
            'INSERT INTO assignments (id, homework_id, student_id, due, created_at) VALUES (?, ?, ?, ?, ?)',
            newId(),
            id,
            s,
            due,
            ctx.now,
          );
      });
      return { id };
    },
    { role: 'teacher' },
  ],
  [
    'PATCH /assignments/:id',
    (ctx, { id }) => {
      ownAssignment(ctx, id);
      ctx.db.run('UPDATE assignments SET due = ? WHERE id = ?', dueDay(ctx, ctx.body.due), id);
      return {};
    },
    { role: 'teacher' },
  ],
  [
    'DELETE /assignments/:id',
    (ctx, { id }) => {
      const a = ownAssignment(ctx, id);
      ctx.db.tx(() => {
        ctx.db.run('DELETE FROM assignments WHERE id = ?', id);
        ctx.db.run('DELETE FROM homework WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM assignments WHERE homework_id = ?1)', a.homework_id);
      });
      return {};
    },
    { role: 'teacher' },
  ],

  /* ───── the student's side ───── */
  [
    'PUT /assignments/:id/ticks',
    (ctx, { id }) => {
      const a = myAssignment(ctx, id);
      const n = JSON.parse(a.steps).length;
      const ticks = [...new Set(list(ctx.body.ticks, 'ticks', { max: 20 }, (i) => int(i, 'ticks', 0, n - 1)))].sort((x, y) => x - y);
      ctx.db.run('UPDATE assignments SET ticks = ? WHERE id = ?', JSON.stringify(ticks), id);
      return {};
    },
    { role: 'student' },
  ],
  [
    'POST /assignments/:id/submit',
    (ctx, { id }) => {
      const a = myAssignment(ctx, id);
      if (!a.audio) throw new Fail(409, 'no_recording_needed');
      if (a.status === 'done') throw new Fail(409, 'reviewed');
      const file = ownFile(ctx, ctx.body.file_id, 'file_id', /^audio\//);
      const seconds = int(ctx.body.seconds, 'seconds', 0, 7200);
      const note = text(ctx.body.note, 'note', { max: 500 });
      ctx.db.tx(() => {
        /* a new recording takes the place of one the teacher has not reviewed yet. What she has already written stays,
           except the moments: they were about the old recording */
        const old = ctx.db.get('SELECT id, draft FROM submissions WHERE assignment_id = ? AND reviewed_at IS NULL', id);
        if (old)
          ctx.db.run(
            'UPDATE submissions SET file_id = ?, seconds = ?, note = ?, created_at = ?, draft = ? WHERE id = ?',
            file,
            seconds,
            note,
            ctx.now,
            old.draft && JSON.stringify({ ...JSON.parse(old.draft), moments: [] }),
            old.id,
          );
        else
          ctx.db.run(
            'INSERT INTO submissions (id, assignment_id, file_id, seconds, note, created_at) VALUES (?, ?, ?, ?, ?, ?)',
            newId(),
            id,
            file,
            seconds,
            note,
            ctx.now,
          );
        ctx.db.run("UPDATE assignments SET status = 'sent' WHERE id = ?", id);
        activeToday(ctx, ctx.user.id);
      });
      return {};
    },
    { role: 'student' },
  ],
  [
    'POST /assignments/:id/complete',
    (ctx, { id }) => {
      const a = myAssignment(ctx, id);
      if (a.audio) throw new Fail(409, 'recording_needed');
      ctx.db.tx(() => {
        ctx.db.run("UPDATE assignments SET status = 'done', done_at = ? WHERE id = ? AND status <> 'done'", ctx.now, id);
        activeToday(ctx, ctx.user.id);
      });
      return {};
    },
    { role: 'student' },
  ],
  [
    'POST /submissions/:id/seen',
    (ctx, { id }) => {
      ctx.db.run(
        `UPDATE submissions SET seen_at = ? WHERE id = ? AND reviewed_at IS NOT NULL AND seen_at IS NULL
           AND assignment_id IN (SELECT id FROM assignments WHERE student_id = ?)`,
        ctx.now,
        id,
        ctx.user.id,
      );
      return {};
    },
    { role: 'student' },
  ],

  /* ───── the teacher's review ───── */
  [
    'PUT /submissions/:id/draft',
    (ctx, { id }) => {
      waiting(ctx, id);
      ctx.db.run('UPDATE submissions SET draft = ? WHERE id = ?', JSON.stringify(review(ctx, ctx.body)), id);
      return {};
    },
    { role: 'teacher' },
  ],
  [
    'POST /submissions/:id/review',
    (ctx, { id }) => {
      const s = waiting(ctx, id);
      const r = { ...review(ctx, ctx.body), verdict: oneOf(ctx.body.verdict, 'verdict', ['ok', 'redo']) };
      if (!Object.keys(r.marks).length && !r.moments.length && !r.comment && !r.voice) throw new Fail(400, 'review_empty');
      /* "read it again" has to say what to read differently */
      if (r.verdict === 'redo' && !Object.values(r.marks).includes('again') && !r.moments.length && !r.comment && !r.voice)
        throw new Fail(400, 'review_reason');
      ctx.db.tx(() => {
        ctx.db.run('UPDATE submissions SET review = ?, draft = NULL, reviewed_at = ? WHERE id = ?', JSON.stringify(r), ctx.now, id);
        const ok = r.verdict === 'ok';
        ctx.db.run(
          'UPDATE assignments SET status = ?, done_at = ? WHERE id = ?',
          ok ? 'done' : 'redo',
          ok ? ctx.now : null,
          s.assignment_id,
        );
      });
      return {};
    },
    { role: 'teacher' },
  ],

  /* ───── materials ───── */
  [
    'POST /materials',
    (ctx) => {
      const b = ctx.body;
      const url = link(b.url, 'url');
      const file = b.file_id ? ownFile(ctx, b.file_id, 'file_id') : null;
      if (!file === !url) throw new Fail(400, 'invalid', { field: b.url === undefined ? 'file_id' : 'url' });
      const id = newId();
      const title = text(b.title, 'title', { min: 1, max: 200 });
      ctx.db.tx(() => {
        ctx.db.run(
          'INSERT INTO materials (id, teacher_id, title, file_id, url, created_at) VALUES (?, ?, ?, ?, ?, ?)',
          id,
          ctx.user.id,
          title,
          file,
          url,
          ctx.now,
        );
        audience(ctx, id, b.student_ids);
      });
      return { id };
    },
    { role: 'teacher' },
  ],
  [
    'PATCH /materials/:id',
    (ctx, { id }) => {
      if (!ctx.db.get('SELECT 1 FROM materials WHERE id = ? AND teacher_id = ?', id, ctx.user.id)) throw new Fail(404, 'not_found');
      ctx.db.tx(() => {
        if (ctx.body.title !== undefined)
          ctx.db.run('UPDATE materials SET title = ? WHERE id = ?', text(ctx.body.title, 'title', { min: 1, max: 200 }), id);
        if (ctx.body.student_ids !== undefined) audience(ctx, id, ctx.body.student_ids);
      });
      return {};
    },
    { role: 'teacher' },
  ],
  [
    'DELETE /materials/:id',
    (ctx, { id }) => {
      if (!ctx.db.run('DELETE FROM materials WHERE id = ? AND teacher_id = ?', id, ctx.user.id).changes) throw new Fail(404, 'not_found');
      return {};
    },
    { role: 'teacher' },
  ],

  /* ───── files ───── */
  [
    'POST /files',
    async (ctx) => {
      const bytes = ctx.bytes;
      if (!bytes?.length) throw new Fail(400, 'file_empty');
      if (bytes.length > MAX_FILE) throw new Fail(413, 'file_big', { mb: MAX_FILE / 1024 / 1024 });
      const type = sniff(bytes);
      if (!type || (ctx.user.role === 'student' && !type.startsWith('audio/'))) throw new Fail(415, 'file_type');
      const id = newId();
      const name = [...String(ctx.query.name ?? '')].slice(0, 100).join('').trim() || 'file';
      /* the row first: if the disk fails, a row without a file is swept away, a file without a row would stay for ever */
      ctx.db.run(
        'INSERT INTO files (id, owner_id, name, type, size, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        id,
        ctx.user.id,
        name,
        type,
        bytes.length,
        ctx.now,
      );
      await ctx.files.put(id, bytes);
      return { id, type, size: bytes.length };
    },
    { raw: true },
  ],
  [
    'GET /files/:id',
    async (ctx, { id }) => {
      const f = ctx.db.get('SELECT * FROM files WHERE id = ?', id);
      if (!f || !canOpen(ctx, f)) throw new Fail(404, 'not_found');
      const bytes = await ctx.files.get(id);
      if (!bytes) throw new Fail(404, 'file_gone');
      return { file: f, bytes };
    },
    { file: true },
  ],
];

/* null: everyone the teacher has now and later; a list: only these students */
const audience = (ctx, materialId, chosen) => {
  const students = chosen ? myStudents(ctx, chosen, 'student_ids') : null;
  /* students in the archive are not on the form; they keep what they had */
  ctx.db.run(
    'DELETE FROM material_students WHERE material_id = ? AND student_id IN (SELECT id FROM users WHERE archived_at IS NULL)',
    materialId,
  );
  ctx.db.run('UPDATE materials SET everyone = ? WHERE id = ?', students ? 0 : 1, materialId);
  for (const s of students ?? []) ctx.db.run('INSERT INTO material_students (material_id, student_id) VALUES (?, ?)', materialId, s);
};

/** The SQL condition "this student sees material m"; parameters: her id, her teacher's id. */
export const MATERIAL_VISIBLE = `(m.teacher_id = ?2 AND (m.everyone = 1
  OR EXISTS (SELECT 1 FROM material_students ms WHERE ms.material_id = m.id AND ms.student_id = ?1)
  OR EXISTS (SELECT 1 FROM assignments a JOIN homework h ON h.id = a.homework_id, json_each(h.materials) j
             WHERE a.student_id = ?1 AND j.value = m.id)))`;

const canOpen = (ctx, f) => {
  const me = ctx.user;
  if (f.owner_id === me.id) return true;
  if (me.role === 'teacher') return Boolean(ctx.db.get('SELECT 1 FROM students WHERE user_id = ? AND teacher_id = ?', f.owner_id, me.id));
  const mine = ctx.db.get('SELECT teacher_id FROM students WHERE user_id = ?', me.id);
  if (ctx.db.get(`SELECT 1 FROM materials m WHERE m.file_id = ?3 AND ${MATERIAL_VISIBLE}`, me.id, mine.teacher_id, f.id)) return true;
  return Boolean(
    ctx.db.get(
      `SELECT 1 FROM submissions s JOIN assignments a ON a.id = s.assignment_id
       WHERE a.student_id = ? AND json_extract(s.review, '$.voice.file_id') = ?`,
      me.id,
      f.id,
    ),
  );
};
