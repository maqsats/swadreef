/* Students, groups, the reading passport, packages and (for the head teacher) other teachers. */
import { createInvite } from './auth.js';
import { date, Fail, idOf, int, link, newId, oneOf, phone, slots, text } from './lib.js';
import { reschedule } from './lessons.js';

export const PROGRAMS = ['tajweed', 'tasheeh', 'individual', 'group'];
/* The reading passport: what a student learns, in order. Names are in src/text.js. */
export const RULES = ['letters', 'vowels', 'madd', 'ghunna', 'qalqala', 'noon', 'meem', 'stops'];

export const ownStudent = (ctx, id) => {
  const row = ctx.db.get(
    `SELECT u.*, s.teacher_id, s.class_id, s.class_since, s.program, s.note, s.passport, s.letters, c.kind FROM students s
     JOIN users u ON u.id = s.user_id JOIN classes c ON c.id = s.class_id WHERE s.user_id = ? AND s.teacher_id = ?`,
    id,
    ctx.user.id,
  );
  if (!row) throw new Fail(404, 'not_found');
  return row;
};
const ownClass = (ctx, id, kind) => {
  const row = ctx.db.get(
    'SELECT * FROM classes WHERE id = ? AND teacher_id = ? AND archived_at IS NULL',
    idOf(id, 'group_id'),
    ctx.user.id,
  );
  if (!row || (kind && row.kind !== kind)) throw new Fail(404, 'not_found');
  return row;
};

const newClass = (ctx, kind, { title = '', meet_url = '', weekly = [] }) => {
  const id = newId();
  ctx.db.run(
    'INSERT INTO classes (id, teacher_id, kind, title, meet_url, generated_to) VALUES (?, ?, ?, ?, ?, ?)',
    id,
    ctx.user.id,
    kind,
    title,
    meet_url,
    ctx.now,
  );
  reschedule(ctx, id, weekly);
  return id;
};

/* Nobody studies in this class any more: its coming lessons go, its history stays */
const closeClass = (ctx, id) => {
  reschedule(ctx, id, []);
  ctx.db.run("UPDATE lessons SET status = 'cancelled' WHERE class_id = ? AND status = 'planned' AND starts_at > ?", id, ctx.now);
  ctx.db.run('UPDATE classes SET archived_at = ? WHERE id = ?', ctx.now, id);
  ctx.db.run('DELETE FROM news WHERE class_id = ?', id);
};

/* She leaves her class: lessons that have passed without a mark stay hers, so they can still be marked */
const leave = (ctx, s) => {
  ctx.db.run(
    `DELETE FROM attendance WHERE student_id = ? AND status IS NULL
       AND lesson_id IN (SELECT id FROM lessons WHERE class_id = ? AND starts_at > ?)`,
    s.id,
    s.class_id,
    ctx.now,
  );
  ctx.db.run(
    `INSERT OR IGNORE INTO attendance (lesson_id, student_id)
     SELECT id, ? FROM lessons WHERE class_id = ? AND status = 'planned' AND starts_at BETWEEN ? AND ?`,
    s.id,
    s.class_id,
    s.kind === 'solo' ? 0 : s.class_since, // individual lessons are all hers, a group had some before she came
    ctx.now,
  );
};

const addPackage = (ctx, studentId, p) => {
  const id = newId();
  ctx.db.run(
    'INSERT INTO packages (id, student_id, lessons, amount, paid_on, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    id,
    studentId,
    int(p?.lessons, 'lessons', 1, 200),
    int(p?.amount ?? 0, 'amount', 0, 100_000_000),
    date(p?.paid_on, 'paid_on'),
    ctx.now,
  );
  return id;
};

export const routes = [
  [
    'POST /students',
    async (ctx) => {
      const b = ctx.body;
      const name = text(b.name, 'name', { min: 1, max: 80 });
      const tel = phone(b.phone, 'phone');
      const program = oneOf(b.program, 'program', PROGRAMS);
      const id = newId();
      ctx.db.tx(() => {
        const classId = b.group_id
          ? ownClass(ctx, b.group_id, 'group').id
          : newClass(ctx, 'solo', { meet_url: link(b.meet_url, 'meet_url'), weekly: slots(b.slots ?? [], 'slots') });
        ctx.db.run("INSERT INTO users (id, role, name, phone, created_at) VALUES (?, 'student', ?, ?, ?)", id, name, tel, ctx.now);
        ctx.db.run(
          'INSERT INTO students (user_id, teacher_id, class_id, class_since, program, note) VALUES (?, ?, ?, ?, ?, ?)',
          id,
          ctx.user.id,
          classId,
          ctx.now,
          program,
          text(b.note, 'note', { max: 2000 }),
        );
        if (b.package) addPackage(ctx, id, b.package);
      });
      return { id, token: await createInvite(ctx, { id }) };
    },
    { role: 'teacher' },
  ],
  [
    'PATCH /students/:id',
    (ctx, { id }) => {
      const s = ownStudent(ctx, id);
      const b = ctx.body;
      ctx.db.tx(() => {
        if (b.name !== undefined) ctx.db.run('UPDATE users SET name = ? WHERE id = ?', text(b.name, 'name', { min: 1, max: 80 }), id);
        if (b.phone !== undefined) ctx.db.run('UPDATE users SET phone = ? WHERE id = ?', phone(b.phone, 'phone'), id);
        if (b.program !== undefined)
          ctx.db.run('UPDATE students SET program = ? WHERE user_id = ?', oneOf(b.program, 'program', PROGRAMS), id);
        if (b.note !== undefined) ctx.db.run('UPDATE students SET note = ? WHERE user_id = ?', text(b.note, 'note', { max: 2000 }), id);

        /* group_id: a group, or null for individual lessons */
        let classId = s.class_id;
        if (b.group_id !== undefined && (b.group_id ? b.group_id !== classId : s.kind === 'group')) {
          classId = b.group_id ? ownClass(ctx, b.group_id, 'group').id : newClass(ctx, 'solo', {});
          leave(ctx, s);
          ctx.db.run('UPDATE students SET class_id = ?, class_since = ? WHERE user_id = ?', classId, ctx.now, id);
          if (s.kind === 'solo') closeClass(ctx, s.class_id);
        }
        const solo = ctx.db.get('SELECT * FROM classes WHERE id = ?', classId);
        if (solo.kind === 'solo') {
          if (b.meet_url !== undefined) ctx.db.run('UPDATE classes SET meet_url = ? WHERE id = ?', link(b.meet_url, 'meet_url'), classId);
          if (b.slots !== undefined) {
            const weekly = slots(b.slots, 'slots');
            if (JSON.stringify(weekly) !== solo.slots) reschedule(ctx, classId, weekly);
          }
        }
      });
      return {};
    },
    { role: 'teacher' },
  ],
  [
    /* an archived student cannot sign in; her history stays and she can be brought back */
    'POST /students/:id/archive',
    (ctx, { id }) => {
      const s = ownStudent(ctx, id);
      ctx.db.tx(() => {
        ctx.db.run('UPDATE users SET archived_at = COALESCE(archived_at, ?) WHERE id = ?', ctx.now, id);
        ctx.db.run('DELETE FROM sessions WHERE user_id = ?', id);
        ctx.db.run('DELETE FROM invites WHERE user_id = ?', id);
        leave(ctx, s);
        if (s.kind === 'solo') closeClass(ctx, s.class_id);
      });
      return {};
    },
    { role: 'teacher' },
  ],
  [
    'POST /students/:id/restore',
    (ctx, { id }) => {
      const s = ownStudent(ctx, id);
      if (!s.archived_at) return {};
      ctx.db.tx(() => {
        ctx.db.run('UPDATE users SET archived_at = NULL WHERE id = ?', id);
        const c = ctx.db.get('SELECT * FROM classes WHERE id = ?', s.class_id);
        /* her old class may be closed by now: individual lessons with the old link, the schedule is set anew.
           What the class did without her is not hers */
        ctx.db.run(
          'UPDATE students SET class_id = ?, class_since = ? WHERE user_id = ?',
          c.archived_at ? newClass(ctx, 'solo', { meet_url: c.meet_url }) : c.id,
          ctx.now,
          id,
        );
      });
      return {};
    },
    { role: 'teacher' },
  ],
  [
    'POST /students/:id/invite',
    async (ctx, { id }) => {
      const s = ownStudent(ctx, id);
      if (s.archived_at) throw new Fail(409, 'archived');
      return { token: await createInvite(ctx, s) };
    },
    { role: 'teacher' },
  ],
  [
    'PUT /students/:id/passport',
    (ctx, { id }) => {
      const s = ownStudent(ctx, id);
      const next = {
        ...JSON.parse(s.passport),
        [oneOf(ctx.body.rule, 'rule', RULES)]: int(ctx.body.level, 'level', 0, 2),
      };
      ctx.db.run('UPDATE students SET passport = ? WHERE user_id = ?', JSON.stringify(next), id);
      return {};
    },
    { role: 'teacher' },
  ],
  ['POST /students/:id/packages', (ctx, { id }) => ({ id: addPackage(ctx, ownStudent(ctx, id).id, ctx.body) }), { role: 'teacher' }],
  [
    'DELETE /packages/:id',
    (ctx, { id }) => {
      const { changes } = ctx.db.run(
        'DELETE FROM packages WHERE id = ? AND student_id IN (SELECT user_id FROM students WHERE teacher_id = ?)',
        id,
        ctx.user.id,
      );
      if (!changes) throw new Fail(404, 'not_found');
      return {};
    },
    { role: 'teacher' },
  ],

  /* ───── groups ───── */
  [
    'POST /groups',
    (ctx) => {
      const b = ctx.body;
      return ctx.db.tx(() => ({
        id: newClass(ctx, 'group', {
          title: text(b.title, 'title', { min: 1, max: 80 }),
          meet_url: link(b.meet_url, 'meet_url'),
          weekly: slots(b.slots ?? [], 'slots'),
        }),
      }));
    },
    { role: 'teacher' },
  ],
  [
    'PATCH /groups/:id',
    (ctx, { id }) => {
      const g = ownClass(ctx, id, 'group');
      const b = ctx.body;
      ctx.db.tx(() => {
        if (b.title !== undefined) ctx.db.run('UPDATE classes SET title = ? WHERE id = ?', text(b.title, 'title', { min: 1, max: 80 }), id);
        if (b.meet_url !== undefined) ctx.db.run('UPDATE classes SET meet_url = ? WHERE id = ?', link(b.meet_url, 'meet_url'), id);
        if (b.slots !== undefined) {
          const weekly = slots(b.slots, 'slots');
          if (JSON.stringify(weekly) !== g.slots) reschedule(ctx, id, weekly);
        }
      });
      return {};
    },
    { role: 'teacher' },
  ],
  [
    'DELETE /groups/:id',
    (ctx, { id }) => {
      ownClass(ctx, id, 'group');
      const busy = ctx.db.get(
        'SELECT 1 FROM students s JOIN users u ON u.id = s.user_id WHERE s.class_id = ? AND u.archived_at IS NULL',
        id,
      );
      if (busy) throw new Fail(409, 'group_busy');
      ctx.db.tx(() => closeClass(ctx, id));
      return {};
    },
    { role: 'teacher' },
  ],

  /* ───── other teachers: only the head teacher ───── */
  [
    'POST /teachers',
    async (ctx) => {
      const id = newId();
      ctx.db.run(
        "INSERT INTO users (id, role, name, phone, created_at) VALUES (?, 'teacher', ?, ?, ?)",
        id,
        text(ctx.body.name, 'name', { min: 1, max: 80 }),
        phone(ctx.body.phone, 'phone'),
        ctx.now,
      );
      return { id, token: await createInvite(ctx, { id }) };
    },
    { role: 'teacher', admin: true },
  ],
  [
    'POST /teachers/:id/invite',
    async (ctx, { id }) => {
      const teacher = ctx.db.get("SELECT * FROM users WHERE id = ? AND role = 'teacher' AND archived_at IS NULL", id);
      if (!teacher) throw new Fail(404, 'not_found');
      return { token: await createInvite(ctx, teacher) };
    },
    { role: 'teacher', admin: true },
  ],
  [
    'POST /teachers/:id/archive',
    (ctx, { id }) => {
      if (id === ctx.user.id) throw new Fail(409, 'not_yourself');
      const busy = ctx.db.get(
        'SELECT 1 FROM students s JOIN users u ON u.id = s.user_id WHERE s.teacher_id = ? AND u.archived_at IS NULL',
        id,
      );
      if (busy) throw new Fail(409, 'teacher_busy');
      const { changes } = ctx.db.run("UPDATE users SET archived_at = ? WHERE id = ? AND role = 'teacher'", ctx.now, id);
      if (!changes) throw new Fail(404, 'not_found');
      ctx.db.run('DELETE FROM sessions WHERE user_id = ?', id);
      ctx.db.run('DELETE FROM invites WHERE user_id = ?', id);
      return {};
    },
    { role: 'teacher', admin: true },
  ],
  [
    'POST /teachers/:id/restore',
    (ctx, { id }) => {
      if (!ctx.db.run("UPDATE users SET archived_at = NULL WHERE id = ? AND role = 'teacher'", id).changes)
        throw new Fail(404, 'not_found');
      return {};
    },
    { role: 'teacher', admin: true },
  ],
];
