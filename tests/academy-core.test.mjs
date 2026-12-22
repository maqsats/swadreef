// The academy's rules, tested through the same requests the app sends, on a database in memory. Run: npm run academy:test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCore } from '../academy/core/index.js';
import { dateOf, DAY, HOUR, login, MINUTE, occurrences, phoneDigits, sniff } from '../academy/core/lib.js';
import { DEMO_PASSWORD, seed } from '../academy/core/seed.js';
import { openDatabase, passwords } from '../academy/server/adapters.mjs';

const START = Date.UTC(2026, 0, 5, 4, 0); // Monday 5 January 2026, 09:00 in Astana
const PASS = 'correct horse';
const fast = passwords({ cost: 2 });
const WEBM = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4, 5, 6, 7, 8]);
const PDF = new TextEncoder().encode('%PDF-1.7 a small file');

const memoryFiles = () => {
  const kept = new Map();
  return {
    kept,
    put: async (id, bytes) => void kept.set(id, bytes),
    get: async (id) => kept.get(id) ?? null,
    drop: async (id) => void kept.delete(id),
  };
};

/** An empty academy with a clock the test moves. */
const academy = async () => {
  const db = openDatabase(':memory:');
  const files = memoryFiles();
  const clock = { now: START };
  const errors = [];
  const core = createCore({ db, files, passwords: fast, now: () => clock.now, log: (e) => errors.push(e) });

  /** A browser: keeps its cookie. Calls answer with the JSON and fail the test on an unexpected status. */
  const browser = (ip = '10.0.0.1') => {
    let token = null;
    const raw = async (line, body, extra = {}) => {
      const [method, path] = line.split(' ');
      const out = await core.handle({ method, path, body, token, ip, ...extra });
      if (out.session) token = out.session.token;
      assert.deepEqual(errors, [], line);
      return out;
    };
    const call = async (line, body, extra) => {
      const out = await raw(line, body, extra);
      assert.equal(out.status, 200, `${line}: ${JSON.stringify(out.json)}`);
      return out.json;
    };
    const refuse = async (status, code, line, body, extra) => {
      const out = await raw(line, body, extra);
      assert.deepEqual([out.status, out.json.error], [status, code], line);
      return out.json;
    };
    /** Signed out: the app is told so calmly, everything else is refused. */
    const isOut = async () => {
      assert.equal((await call('GET /state')).role, null);
      await refuse(401, 'signed_out', 'PATCH /me', {});
    };
    const upload = (bytes, name = 'a') => call('POST /files', undefined, { bytes, query: { name } });
    return { raw, call, refuse, isOut, upload, get token() { return token; }, set token(v) { token = v; } }; // prettier-ignore
  };

  const join = async (token, login, name = 'Someone') => {
    const b = browser();
    await b.call('POST /invite/accept', { token, name, login, password: PASS });
    return b;
  };
  const head = await join(await core.firstLink(), '+7 701 000 00 01', 'Ada Lovelace');
  const student = async (teacher, phone, more = {}) => {
    const { id, token } = await teacher.call('POST /students', { name: 'Grace Hopper', phone, program: 'tajweed', slots: [[2, '13:00'], [4, '13:00']], ...more }); // prettier-ignore
    return { id, ...(await join(token, phone, more.name ?? 'Grace Hopper')) };
  };
  return { db, files, clock, core, browser, join, head, student };
};
const byId = (list, id) => list.find((x) => x.id === id);

/* ───── small pieces ───── */

test('phones are recognised in every usual spelling, emails too', () => {
  for (const s of ['+7 701 234 56 78', '8 (701) 234-56-78', '7012345678', '77012345678']) assert.equal(login(s), '77012345678', s);
  assert.equal(login('+8 701 234 56 78'), '77012345678', 'a slip of the hand');
  for (const [s, d] of [['+998 90 123 45 67', '998901234567'], ['+65 8123 4567', '6581234567'], ['+84 912 345 678', '84912345678'], ['+47 912 34 567', '4791234567']]) assert.equal(phoneDigits(s), d, s); // prettier-ignore
  assert.equal(login(' Ada@Example.com '), 'ada@example.com');
  for (const s of ['', 'ada', '12345', 'a@b', '7701234567890123', 'tel 77012345678']) assert.equal(login(s), '', s);
});

test('weekly slots give lessons in Astana time', () => {
  const list = occurrences([[1, '09:00'], [0, '00:30']], START, START + 8 * DAY); // prettier-ignore
  assert.deepEqual(
    list.map((t) => new Date(t + 5 * HOUR).toISOString().slice(0, 16)),
    ['2026-01-05T09:00', '2026-01-11T00:30', '2026-01-12T09:00'],
  );
  assert.equal(dateOf(Date.UTC(2026, 0, 5, 19, 0)), '2026-01-06');
});

test('files are recognised by content, not by name', () => {
  assert.equal(sniff(WEBM), 'audio/webm');
  assert.equal(sniff(PDF), 'application/pdf');
  assert.equal(sniff(new TextEncoder().encode('<svg onload=alert(1)>')), null);
  assert.equal(sniff(new TextEncoder().encode('<html>')), null);
  assert.equal(sniff(new TextEncoder().encode('\0\0\0\x18ftypheic')), null);
  assert.equal(sniff(new TextEncoder().encode('\0\0\0\x18ftypM4A ')), 'audio/mp4');
  assert.equal(sniff(new Uint8Array()), null);
});

/* ───── signing in ───── */

test('the first link makes the head teacher once; after that there is no first link', async () => {
  const { core, head } = await academy();
  const s = await head.call('GET /state');
  assert.deepEqual([s.role, s.me.name, s.me.login, s.me.admin], ['teacher', 'Ada Lovelace', '77010000001', true]);
  assert.equal(await core.firstLink(), null);
});

test('an invitation opens one account once, and expires', async () => {
  const { head, browser, clock } = await academy();
  const { token } = await head.call('POST /students', { name: 'Grace', phone: '8 701 000 00 02', program: 'tajweed' });
  const b = browser();
  assert.deepEqual(await b.call('POST /invite', { token }), { name: 'Grace', role: 'student', login: '77010000002', reset: false, instead: null }); // prettier-ignore
  await b.refuse(400, 'password_short', 'POST /invite/accept', { token, name: 'Grace', login: '77010000002', password: 'short' });
  await b.refuse(400, 'password_weak', 'POST /invite/accept', { token, name: 'Grace', login: '77010000002', password: '12345678' });
  await b.refuse(400, 'password_weak', 'POST /invite/accept', { token, name: 'Grace', login: '77010000002', password: '77010000002' });
  await b.refuse(409, 'login_taken', 'POST /invite/accept', { token, name: 'Grace', login: '77010000001', password: PASS });
  await b.call('POST /invite/accept', { token, name: 'Grace', login: '77010000002', password: PASS });
  assert.equal((await b.call('GET /state')).role, 'student');
  await browser().refuse(404, 'invite_gone', 'POST /invite', { token });
  await browser().refuse(404, 'invite_gone', 'POST /invite/accept', { token, name: 'x', login: '77010000009', password: PASS });

  const late = await head.call('POST /students', { name: 'Late', phone: '', program: 'tajweed' });
  clock.now += 15 * DAY;
  await browser().refuse(404, 'invite_gone', 'POST /invite', { token: late.token });
});

test('a link used twice at the same moment makes one account', async () => {
  const { head, browser } = await academy();
  const { token } = await head.call('POST /students', { name: 'Grace', program: 'tajweed' });
  const two = await Promise.all(
    ['77010000002', '77010000003'].map((login) => browser().raw('POST /invite/accept', { token, name: 'G', login, password: PASS })),
  );
  assert.deepEqual(two.map((r) => r.status).sort(), [200, 404]);
});

test('signing in and out: any spelling of the phone, one answer for every mistake', async () => {
  const { head, browser, student } = await academy();
  await student(head, '77010000002');
  const b = browser();
  await b.isOut();
  await b.refuse(401, 'wrong_login', 'POST /login', { login: '77010000002', password: 'wrong' });
  await b.refuse(401, 'wrong_login', 'POST /login', { login: '77019999999', password: PASS });
  await b.refuse(400, 'login_format', 'POST /login', { login: 'grace', password: PASS });
  assert.deepEqual(await b.call('POST /login', { login: '8 (701) 000-00-02', password: PASS }), { role: 'student' });
  const old = b.token;
  await b.call('POST /logout');
  assert.equal(b.token, null);
  b.token = old;
  await b.isOut();
});

test('guessing is stopped after eight tries, the right password included, and allowed again later', async () => {
  const { head, browser, student, clock } = await academy();
  await student(head, '77010000002');
  const thief = browser('6.6.6.6');
  for (let i = 0; i < 8; i++) await thief.refuse(401, 'wrong_login', 'POST /login', { login: '77010000002', password: 'no' + i });
  const { minutes } = await thief.refuse(429, 'too_many', 'POST /login', { login: '77010000002', password: PASS });
  assert.equal(minutes, 15);
  await browser('10.0.0.7').call('POST /login', { login: '77010000002', password: PASS }); // she herself still gets in
  clock.now += 16 * MINUTE;
  await thief.refuse(401, 'wrong_login', 'POST /login', { login: '77010000002', password: 'no' });
});

test('many guesses at once do not slip past the limit', async () => {
  const { head, browser, student } = await academy();
  await student(head, '77010000002');
  const all = await Promise.all(
    Array.from({ length: 30 }, (_, i) => browser('6.6.6.6').raw('POST /login', { login: '77010000002', password: 'guess' + i })),
  );
  assert.equal(all.filter((r) => r.status === 401).length, 8);
});

test('changing the password needs the old one and signs other devices out', async () => {
  const { head, browser, student } = await academy();
  const s = await student(head, '77010000002');
  const phone = browser();
  await phone.call('POST /login', { login: '77010000002', password: PASS });
  await phone.refuse(400, 'wrong_password', 'POST /password', { current: 'nope', password: 'a new password' });
  await phone.call('POST /password', { current: PASS, password: 'a new password' });
  await phone.call('GET /state');
  await s.isOut();
  await browser().refuse(401, 'wrong_login', 'POST /login', { login: '77010000002', password: PASS });
  await browser().call('POST /login', { login: '77010000002', password: 'a new password' });
});

test('a refused new password is not a guess at the old one', async () => {
  const { head } = await academy();
  for (let i = 0; i < 12; i++) await head.refuse(400, 'password_short', 'POST /password', { current: PASS, password: 'short' });
  await head.call('POST /password', { current: PASS, password: 'three plain words' });
});

test('a forgotten password: the teacher sends a new link, the login stays, old sessions end', async () => {
  const { head, browser, student } = await academy();
  const s = await student(head, '77010000002');
  const { token } = await head.call(`POST /students/${s.id}/invite`);
  await s.call('GET /state'); // until the link is used nothing changes
  const b = browser();
  assert.equal((await b.call('POST /invite', { token })).reset, true);
  await b.call('POST /invite/accept', { token, login: '77019999999', name: 'Someone else', password: 'brand new one' });
  const me = (await b.call('GET /state')).me;
  assert.deepEqual([me.login, me.name], ['77010000002', 'Grace Hopper']);
  await s.isOut();
});

test('a session lives while it is used and ends after two months of silence', async () => {
  const { head, clock } = await academy();
  for (let i = 0; i < 5; i++) {
    clock.now += 40 * DAY;
    await head.call('GET /state');
  }
  clock.now += 61 * DAY;
  await head.isOut();
});

/* ───── who may do what ───── */

test('a student cannot use anything of the teacher, and nobody can use anything signed out', async () => {
  const { head, student, browser, db } = await academy();
  const s = await student(head, '77010000002');
  const lesson = db.get('SELECT id FROM lessons LIMIT 1').id;
  const teacherOnly = [
    'POST /students', `GET /students/${s.id}`, `PATCH /students/${s.id}`, `POST /students/${s.id}/archive`, `POST /students/${s.id}/restore`,
    `POST /students/${s.id}/invite`, `PUT /students/${s.id}/passport`, `POST /students/${s.id}/packages`, 'DELETE /packages/x', 'POST /groups',
    'PATCH /groups/x', 'DELETE /groups/x', 'POST /teachers', 'POST /teachers/x/invite', 'POST /teachers/x/archive', 'POST /lessons',
    `PATCH /lessons/${lesson}`, `POST /lessons/${lesson}/finish`, `POST /lessons/${lesson}/reopen`, 'POST /homework', 'PATCH /assignments/x',
    'DELETE /assignments/x', 'PUT /submissions/x/draft', 'POST /submissions/x/review', 'POST /materials', 'PATCH /materials/x', 'DELETE /materials/x',
  ]; // prettier-ignore
  for (const line of teacherOnly) await s.refuse(403, 'forbidden', line, {});
  const studentOnly = [`PUT /lessons/${lesson}/away`, 'PUT /assignments/x/ticks', 'POST /assignments/x/submit', 'POST /assignments/x/complete', 'POST /submissions/x/seen']; // prettier-ignore
  for (const line of studentOnly) await head.refuse(403, 'forbidden', line, {});
  for (const line of [...teacherOnly, ...studentOnly, 'PATCH /me', 'POST /password', 'POST /logout-others', 'POST /files', 'GET /files/x'])
    await browser().refuse(401, 'signed_out', line, {});
  await head.refuse(404, 'not_found', 'GET /nothing');
  await head.refuse(405, 'not_found', 'DELETE /state');
});

test('a teacher sees and changes only her own students, lessons, tasks and materials; only the head adds teachers', async () => {
  const { head, student, join, db } = await academy();
  const mine = await student(head, '77010000002');
  const other = await join((await head.call('POST /teachers', { name: 'Paul Smith', phone: '' })).token, '77010000005', 'Paul Smith');
  await other.refuse(403, 'forbidden', 'POST /teachers', { name: 'x' });

  await head.call('POST /homework', { title: 'Read', due: '2026-01-10', student_ids: [mine.id] });
  const assignment = (await mine.call('GET /state')).assignments[0].id;
  await mine.call(`POST /assignments/${assignment}/submit`, { file_id: (await mine.upload(WEBM)).id, seconds: 5 });
  const submission = (await head.call('GET /state')).queue[0];
  const material = (await head.call('POST /materials', { title: 'Notes', file_id: (await head.upload(PDF)).id })).id;
  const { package: pack } = { package: (await head.call(`POST /students/${mine.id}/packages`, { lessons: 8, paid_on: '2026-01-05' })).id };
  const lesson = db.get('SELECT id, class_id FROM lessons LIMIT 1');

  const s = await other.call('GET /state');
  assert.deepEqual([s.students, s.classes, s.lessons, s.queue, s.open, s.materials, s.teachers], [[], [], [], [], [], [], null]);
  for (const [line, body] of [
    [`GET /students/${mine.id}`], [`PATCH /students/${mine.id}`, { name: 'x' }], [`POST /students/${mine.id}/archive`],
    [`POST /students/${mine.id}/invite`], [`PUT /students/${mine.id}/passport`, { rule: 'madd', level: 2 }],
    [`POST /students/${mine.id}/packages`, { lessons: 1, paid_on: '2026-01-05' }], [`DELETE /packages/${pack}`],
    [`PATCH /lessons/${lesson.id}`, { status: 'cancelled' }], [`POST /lessons/${lesson.id}/finish`, { people: [] }],
    [`POST /lessons/${lesson.id}/reopen`], ['POST /lessons', { class_id: lesson.class_id, starts_at: START }],
    [`PATCH /assignments/${assignment}`, { due: '2026-02-01' }], [`DELETE /assignments/${assignment}`],
    [`PUT /submissions/${submission.id}/draft`, {}], [`POST /submissions/${submission.id}/review`, { verdict: 'ok', comment: 'x' }],
    [`PATCH /materials/${material}`, { title: 'x' }], [`DELETE /materials/${material}`], [`GET /files/${submission.file_id}`],
  ]) await other.refuse(404, 'not_found', line, body); // prettier-ignore
  await other.refuse(400, 'invalid', 'POST /homework', { title: 'x', due: '2026-01-10', student_ids: [mine.id] });

  await head.refuse(409, 'not_yourself', 'POST /teachers/head/archive');
  const paul = (await head.call('GET /state')).teachers.find((x) => x.name === 'Paul Smith');
  await student(other, '77010000008');
  await head.refuse(409, 'teacher_busy', `POST /teachers/${paul.id}/archive`);
});

/* ───── lessons and packages ───── */

test('a schedule makes five weeks of lessons, keeps making them, and never makes one twice', async () => {
  const { head, student, clock } = await academy();
  await student(head, '77010000002');
  const planned = async () => (await head.call('GET /state')).lessons.map((l) => l.starts_at);
  const first = await planned();
  assert.equal(first.length, 10);
  assert.equal(new Date(first[0]).toISOString(), '2026-01-06T08:00:00.000Z');
  assert.deepEqual(await planned(), first);
  clock.now += 21 * DAY;
  const later = await planned();
  assert.equal(later.length, 16);
  assert.equal(new Set(later).size, 16);
});

test('a new schedule replaces coming lessons but keeps the ones that were moved or finished', async () => {
  const { head, student, clock } = await academy();
  const s = await student(head, '77010000002');
  const before = (await head.call('GET /state')).lessons;
  await head.call(`PATCH /lessons/${before[1].id}`, { starts_at: before[1].starts_at + DAY });
  await s.call(`PUT /lessons/${before[2].id}/away`, { note: 'exam' }); // about a time that is no more
  clock.now = before[0].starts_at + HOUR;
  await head.call(`POST /lessons/${before[0].id}/finish`, { people: [{ id: s.id, status: 'here' }] });
  await head.call(`PATCH /students/${s.id}`, { slots: [[6, '10:00']] }); // prettier-ignore
  const after = (await head.call('GET /state')).lessons;
  const kept = after.filter((l) => before.some((b) => b.id === l.id)).map((l) => l.id);
  assert.deepEqual(kept, [before[0].id, before[1].id]);
  assert.equal(after.length - kept.length, 5);
  assert.ok(after.filter((l) => !kept.includes(l.id)).every((l) => new Date(l.starts_at + 5 * HOUR).getUTCDay() === 6));
});

test('lessons can be moved, cancelled, brought back and added; two at the same time are refused', async () => {
  const { head, student } = await academy();
  const s = await student(head, '77010000002');
  const [a, b] = (await head.call('GET /state')).lessons;
  await head.refuse(409, 'lesson_exists', `PATCH /lessons/${a.id}`, { starts_at: b.starts_at });
  await head.call(`PATCH /lessons/${b.id}`, { status: 'cancelled' });
  await head.call(`PATCH /lessons/${a.id}`, { starts_at: b.starts_at });
  const mine = (await s.call('GET /state')).lessons;
  assert.deepEqual([byId(mine, a.id).moved, byId(mine, b.id).status], [true, 'cancelled']);
  const classId = a.class_id;
  await head.refuse(409, 'lesson_exists', 'POST /lessons', { class_id: classId, starts_at: b.starts_at });
  const { id } = await head.call('POST /lessons', { class_id: classId, starts_at: a.starts_at });
  assert.equal(byId((await head.call('GET /state')).lessons, id).status, 'planned');
  await head.refuse(400, 'invalid', 'POST /lessons', { class_id: classId, starts_at: 'tomorrow' });
});

test('the package counts lessons she was at or missed, not excused ones; reopening gives the lesson back', async () => {
  const { head, student, clock } = await academy();
  const s = await student(head, '77010000002', { package: { lessons: 8, amount: 80000, paid_on: '2026-01-05' } });
  const lessons = (await head.call('GET /state')).lessons;
  await head.refuse(409, 'lesson_ahead', `POST /lessons/${lessons[0].id}/finish`, { people: [{ id: s.id, status: 'here' }] });
  clock.now += 12 * DAY;
  for (const [i, status] of ['here', 'missed', 'excused'].entries())
    await head.call(`POST /lessons/${lessons[i].id}/finish`, { topic: 'Madd', people: [{ id: s.id, status }] });
  assert.deepEqual((await s.call('GET /state')).balance, { paid: 8, used: 2, left: 6, last: 8 });
  await head.call(`POST /lessons/${lessons[1].id}/reopen`);
  assert.equal((await s.call('GET /state')).balance.left, 7);
  await head.refuse(409, 'lesson_closed', `PATCH /lessons/${lessons[0].id}`, { status: 'cancelled' });
  await head.refuse(400, 'invalid', `POST /lessons/${lessons[3].id}/finish`, { people: [{ id: 'stranger', status: 'here' }] });
  const { packages } = await head.call(`GET /students/${s.id}`);
  await head.call(`DELETE /packages/${packages[0].id}`);
  assert.equal((await s.call('GET /state')).balance.left, -1);
});

test('a student says she cannot come and changes her mind, but not about a lesson that has begun', async () => {
  const { head, student, clock } = await academy();
  const s = await student(head, '77010000002');
  const [a] = (await head.call('GET /state')).lessons;
  await s.call(`PUT /lessons/${a.id}/away`, { note: 'exam' });
  const seen = byId((await head.call('GET /state')).lessons, a.id).people[0];
  assert.deepEqual([seen.id, seen.status, seen.away_at, seen.away_note], [s.id, null, START, 'exam']);
  await s.call(`PUT /lessons/${a.id}/away`, { away: false });
  assert.deepEqual(byId((await head.call('GET /state')).lessons, a.id).people, []);
  clock.now = a.starts_at + MINUTE;
  await s.refuse(409, 'lesson_closed', `PUT /lessons/${a.id}/away`, {});
});

test('groups: shared lessons, own attendance; a student moves between group and individual lessons', async () => {
  const { head, student, clock } = await academy();
  const { id: group } = await head.call('POST /groups', { title: 'Weekend', slots: [[6, '15:00']], meet_url: 'meet.example.com/x' }); // prettier-ignore
  const a = await student(head, '77010000002', { group_id: group });
  const b = await student(head, '77010000003', { group_id: group, name: 'Mary Shelley' });
  let t = await head.call('GET /state');
  assert.equal(t.classes.length, 1);
  assert.equal(t.classes[0].meet_url, 'https://meet.example.com/x');
  const [l] = t.lessons;
  clock.now = l.starts_at + HOUR;
  await head.call(`POST /lessons/${l.id}/finish`, { people: [{ id: a.id, status: 'here' }, { id: b.id, status: 'missed' }] }); // prettier-ignore
  assert.equal((await a.call('GET /state')).lessons[0].mine, 'here');
  assert.equal((await b.call('GET /state')).lessons[0].mine, 'missed');
  assert.ok(!JSON.stringify(await a.call('GET /state')).includes('Mary'), 'a student does not see who else studies');
  await head.refuse(409, 'group_busy', `DELETE /groups/${group}`);

  await head.call(`PATCH /students/${a.id}`, { group_id: null, slots: [[1, '10:00']] }); // prettier-ignore
  const s = await a.call('GET /state');
  assert.equal(s.class.kind, 'solo');
  assert.equal(s.lessons[0].mine, 'here', 'what she attended stays with her');
  assert.ok(s.lessons.slice(1).every((x) => new Date(x.starts_at + 5 * HOUR).getUTCDay() === 1));
  await head.call(`PATCH /students/${a.id}`, { group_id: group });
  t = await head.call('GET /state');
  assert.equal(t.classes.length, 1, 'the empty individual class is closed');
  assert.ok(t.lessons.every((x) => x.class_id === group));
});

test('an archived student is signed out and out of the lists; she can be brought back', async () => {
  const { head, student, browser } = await academy();
  const s = await student(head, '77010000002');
  await head.call(`POST /students/${s.id}/archive`);
  await s.isOut();
  await browser().refuse(401, 'wrong_login', 'POST /login', { login: '77010000002', password: PASS });
  let t = await head.call('GET /state');
  assert.deepEqual([t.students[0].archived, t.lessons.length], [true, 0]);
  await head.refuse(409, 'archived', `POST /students/${s.id}/invite`);
  await head.call(`POST /students/${s.id}/restore`);
  await browser().call('POST /login', { login: '77010000002', password: PASS });
  await head.call(`PATCH /students/${s.id}`, { slots: [[1, '10:00']] }); // prettier-ignore
  t = await head.call('GET /state');
  assert.deepEqual([t.students[0].archived, t.lessons.length], [false, 5]);
});

test('a second weekly time leaves the lessons of the first as they are, with what was said about them', async () => {
  const { head, student } = await academy();
  const s = await student(head, '77010000002');
  const before = (await head.call('GET /state')).lessons;
  await s.call(`PUT /lessons/${before[1].id}/away`, { note: 'exam' });
  await head.call(`PATCH /students/${s.id}`, { slots: [[2, '13:00'], [4, '13:00'], [6, '10:00']] }); // prettier-ignore
  const after = (await head.call('GET /state')).lessons;
  assert.deepEqual(before.filter((b) => !after.some((l) => l.id === b.id)), []); // prettier-ignore
  assert.equal(byId(after, before[1].id).people[0].away_note, 'exam');
  assert.equal(after.length, before.length + 5);
});

test('a new time does not add a second lesson to a day that has had its lesson', async () => {
  const { head, student, clock } = await academy();
  const s = await student(head, '77010000002');
  const today = async () => (await head.call('GET /state')).lessons.filter((l) => dateOf(l.starts_at) === dateOf(clock.now)).map((l) => l.status); // prettier-ignore
  const [first] = (await head.call('GET /state')).lessons;
  clock.now = first.starts_at + HOUR;
  await head.call(`POST /lessons/${first.id}/finish`, { people: [{ id: s.id, status: 'here' }] });
  await head.call(`PATCH /students/${s.id}`, { slots: [[2, '19:00']] }); // prettier-ignore
  assert.deepEqual(await today(), ['done']);
  clock.now += 7 * DAY;
  assert.deepEqual(await today(), ['planned']);
  await head.call(`PATCH /students/${s.id}`, { slots: [[2, '20:00']] }); // prettier-ignore
  assert.deepEqual(await today(), ['planned'], 'today was still ahead: it is replaced, not doubled');
});

test('a cancelled lesson does not come back on top of another one', async () => {
  const { head, student } = await academy();
  await student(head, '77010000002');
  const { lessons } = await head.call('GET /state');
  const { id, class_id, starts_at } = lessons[0];
  await head.call(`PATCH /lessons/${id}`, { status: 'cancelled' });
  await head.call('POST /lessons', { class_id, starts_at });
  await head.refuse(409, 'lesson_exists', `PATCH /lessons/${id}`, { status: 'planned' });
});

test('a lesson nobody has marked stays with the student who changes her class or leaves', async () => {
  for (const how of ['group', 'archive']) {
    const { head, student, clock } = await academy();
    const s = await student(head, '77010000002');
    const { id: group } = await head.call('POST /groups', { title: 'Weekend', slots: [[6, '15:00']] }); // prettier-ignore
    const [l, next] = (await head.call('GET /state')).lessons;
    clock.now = l.starts_at + 2 * HOUR;
    if (how === 'group') await head.call(`PATCH /students/${s.id}`, { group_id: group });
    else await head.call(`POST /students/${s.id}/archive`);
    const mine = async () => byId((await head.call('GET /state')).lessons, l.id);
    assert.deepEqual([(await mine()).status, (await mine()).people.map((p) => p.id)], ['planned', [s.id]], how);
    assert.equal(byId((await head.call('GET /state')).lessons, next.id), undefined, 'coming lessons of the old class are gone');
    await head.refuse(409, 'lesson_closed', `PATCH /lessons/${l.id}`, { starts_at: l.starts_at + 7 * DAY });
    await head.call(`POST /lessons/${l.id}/finish`, { people: [{ id: s.id, status: 'here' }] });
    await head.call(`POST /lessons/${l.id}/reopen`);
    assert.equal((await mine()).people[0].id, s.id, 'still hers after the mark is taken off');
    await head.call(`POST /lessons/${l.id}/finish`, { people: [{ id: s.id, status: 'here' }] });
    assert.equal(byId((await head.call('GET /state')).students, s.id).balance.used, 1);
  }
});

test('the app learns since when a student is in her class', async () => {
  const { head, student, clock } = await academy();
  const { id: group } = await head.call('POST /groups', { title: 'Weekend', slots: [[6, '15:00']] }); // prettier-ignore
  const s = await student(head, '77010000002');
  clock.now += 10 * DAY;
  await head.call(`PATCH /students/${s.id}`, { group_id: group });
  assert.equal((await head.call('GET /state')).students[0].class_since, clock.now);
});

test('an archived account gives its phone up to the same person added anew', async () => {
  const { head, student, join, browser } = await academy();
  const old = await student(head, '77010000002');
  await head.call(`POST /students/${old.id}/archive`);
  const again = await student(head, '77010000002', { name: 'Grace again' });
  assert.equal((await again.call('GET /state')).me.name, 'Grace again');
  await head.call(`POST /students/${old.id}/restore`);
  assert.equal(byId((await head.call('GET /state')).students, old.id).joined, false, 'brought back, she needs a new link');

  const { id, token } = await head.call('POST /teachers', { name: 'Mary Shelley', phone: '77010000009' });
  await join(token, '77010000009');
  await head.call(`POST /teachers/${id}/archive`);
  await browser().refuse(401, 'wrong_login', 'POST /login', { login: '77010000009', password: PASS });
  assert.equal(byId((await head.call('GET /state')).teachers, id).archived, true);
  await head.call(`POST /teachers/${id}/restore`);
  await browser().call('POST /login', { login: '77010000009', password: PASS });
});

test('the same press sent twice is done once; the next press is a new one', async () => {
  const { head, student } = await academy();
  const s = await student(head, '77010000002');
  const pay = (once) => head.call(`POST /students/${s.id}/packages`, { lessons: 8, amount: 80000, paid_on: '2026-01-05' }, { once });
  const [a, b] = await Promise.all([pay('k1'), pay('k1')]);
  assert.equal(a.id, b.id);
  assert.equal((await pay('k1')).id, a.id);
  assert.notEqual((await pay('k2')).id, a.id);
  assert.equal(byId((await head.call('GET /state')).students, s.id).balance.paid, 16);
  await head.refuse(400, 'invalid', 'POST /groups', { title: '' }, { once: 'k3' });
  await head.call('POST /groups', { title: 'Weekend' }, { once: 'k3' }); // a refusal is not remembered
});

/* ───── homework ───── */

test('a replaced recording keeps what the teacher has written, but not a review of what she has not heard', async () => {
  const { head, student } = await academy();
  const s = await student(head, '77010000002');
  await head.refuse(400, 'due_past', 'POST /homework', { title: 'Late', due: '2026-01-04', student_ids: [s.id] });
  await head.call('POST /homework', { title: 'Al-Fatiha', due: '2026-01-05', student_ids: [s.id] });
  const { id } = (await s.call('GET /state')).assignments[0];
  const send = async () => {
    const { id: file_id } = await s.upload(WEBM);
    await s.call(`POST /assignments/${id}/submit`, { file_id, seconds: 40 });
    return file_id;
  };
  const first = await send();
  const [{ id: sub }] = (await head.call('GET /state')).queue;
  const words = { comment: 'Almost', marks: { madd: 'again' }, moments: [{ at: 3, text: 'here' }] };
  await head.call(`PUT /submissions/${sub}/draft`, { ...words, file_id: first });
  const second = await send();
  const [now] = (await head.call('GET /state')).queue;
  assert.deepEqual([now.id, now.file_id, now.draft.comment, now.draft.moments], [sub, second, 'Almost', []]);
  await head.refuse(409, 'recording_replaced', `PUT /submissions/${sub}/draft`, { ...words, file_id: first });
  await head.refuse(409, 'recording_replaced', `POST /submissions/${sub}/review`, { ...words, verdict: 'ok', file_id: first });
  await head.call(`POST /submissions/${sub}/review`, { comment: 'Good', verdict: 'ok', file_id: second });
});

test('homework: given, ticked, recorded, sent again, reviewed with moments, repeated and accepted', async () => {
  const { head, student } = await academy();
  const s = await student(head, '77010000002');
  await head.call('POST /homework', { title: 'Al-Fatiha', steps: ['Listen', 'Read'], due: '2026-01-10', student_ids: [s.id] });
  const mine = async () => (await s.call('GET /state')).assignments[0];
  const { id } = await mine();
  await s.call(`PUT /assignments/${id}/ticks`, { ticks: [1, 0, 1] });
  assert.deepEqual((await mine()).ticks, [0, 1]);
  await s.refuse(400, 'invalid', `PUT /assignments/${id}/ticks`, { ticks: [2] });
  await s.refuse(409, 'recording_needed', `POST /assignments/${id}/complete`);

  const submit = async () => s.call(`POST /assignments/${id}/submit`, { file_id: (await s.upload(WEBM)).id, seconds: 40, note: 'line 3?' });
  await submit();
  await submit(); // she re-recorded before the teacher listened
  let { queue } = await head.call('GET /state');
  assert.equal(queue.length, 1);
  const first = queue[0];
  await head.raw(`GET /files/${first.file_id}`).then((r) => assert.deepEqual([r.status, r.file.type], [200, 'audio/webm']));

  await head.refuse(400, 'review_empty', `POST /submissions/${first.id}/review`, { verdict: 'redo' });
  await head.refuse(400, 'invalid', `POST /submissions/${first.id}/review`, { verdict: 'redo', marks: { nonsense: 'ok' } });
  await head.call(`PUT /submissions/${first.id}/draft`, { marks: { madd: 'again' }, comment: 'half a thought' });
  assert.equal((await head.call('GET /state')).queue[0].draft.comment, 'half a thought');
  assert.equal((await mine()).recordings[0].review, null, 'a draft is not shown to the student');

  const voice = await head.upload(WEBM);
  await head.call(`POST /submissions/${first.id}/review`, {
    verdict: 'redo',
    marks: { madd: 'again', stops: 'ok', letters: null },
    moments: [{ at: 20, text: 'longer' }, { at: 3, mark: 'madd', text: '' }], // prettier-ignore
    comment: 'Once more',
    voice: { file_id: voice.id, seconds: 9 },
  });
  await head.refuse(409, 'reviewed', `POST /submissions/${first.id}/review`, { verdict: 'ok', comment: 'x' });
  let a = await mine();
  assert.equal(a.status, 'redo');
  assert.deepEqual(a.recordings[0].review.moments.map((m) => m.at), [3, 20]); // prettier-ignore
  assert.deepEqual(a.recordings[0].review.marks, { madd: 'again', stops: 'ok' });
  assert.equal((await s.raw(`GET /files/${voice.id}`)).status, 200, 'she can hear the voice answer');
  assert.equal(a.recordings[0].seen, false);
  await s.call(`POST /submissions/${first.id}/seen`);
  assert.equal((await mine()).recordings[0].seen, true);

  await submit();
  ({ queue } = await head.call('GET /state'));
  assert.deepEqual([queue[0].attempt, queue[0].previous.comment], [2, 'Once more']);
  await head.call(`POST /submissions/${queue[0].id}/review`, { verdict: 'ok', comment: 'Well done' });
  a = await mine();
  assert.deepEqual([a.status, a.recordings.length], ['done', 2]);
  await s.refuse(409, 'reviewed', `POST /assignments/${id}/submit`, { file_id: first.file_id, seconds: 1 });
});

test('a task without a recording is finished by the student herself', async () => {
  const { head, student } = await academy();
  const s = await student(head, '77010000002');
  await head.call('POST /homework', { title: 'Listen', audio: false, due: '2026-01-10', student_ids: [s.id] });
  const { id } = (await s.call('GET /state')).assignments[0];
  await s.refuse(409, 'no_recording_needed', `POST /assignments/${id}/submit`, { file_id: 'x', seconds: 1 });
  await s.call(`POST /assignments/${id}/complete`);
  assert.equal((await s.call('GET /state')).assignments[0].status, 'done');
});

test('tasks: a new date, removing one copy leaves the others, earlier tasks can be given again', async () => {
  const { head, student } = await academy();
  const a = await student(head, '77010000002');
  const b = await student(head, '77010000003');
  await head.call('POST /homework', { title: 'Read', steps: ['Aloud'], due: '2026-01-10', student_ids: [a.id, b.id, a.id] });
  const { open } = await head.call('GET /state');
  assert.equal(open.length, 2);
  const mine = open.find((x) => x.student_id === a.id);
  await head.call(`PATCH /assignments/${mine.id}`, { due: '2026-01-20' });
  await head.refuse(400, 'invalid', `PATCH /assignments/${mine.id}`, { due: '2026-02-30' });
  assert.equal((await a.call('GET /state')).assignments[0].due, '2026-01-20');
  await head.call(`DELETE /assignments/${mine.id}`);
  assert.equal((await a.call('GET /state')).assignments.length, 0);
  assert.equal((await b.call('GET /state')).assignments.length, 1);
  assert.deepEqual((await head.call('GET /state')).recent.map((h) => [h.title, h.steps]), [['Read', ['Aloud']]]); // prettier-ignore
});

/* ───── files and materials ───── */

test('files: only recordings from students, nothing runnable, nobody else can open them', async () => {
  const { head, student } = await academy();
  const a = await student(head, '77010000002');
  const b = await student(head, '77010000003');
  await a.refuse(415, 'file_type', 'POST /files', undefined, { bytes: PDF });
  await head.refuse(415, 'file_type', 'POST /files', undefined, { bytes: new TextEncoder().encode('<html><script>') });
  await head.refuse(400, 'file_empty', 'POST /files', undefined, { bytes: new Uint8Array() });
  const { id } = await a.upload(WEBM);
  assert.equal((await a.raw(`GET /files/${id}`)).status, 200);
  assert.equal((await head.raw(`GET /files/${id}`)).status, 200);
  await b.refuse(404, 'not_found', `GET /files/${id}`);
  /* and somebody else's file cannot be handed in as one's own */
  await head.call('POST /homework', { title: 'Read', due: '2026-01-10', student_ids: [b.id] });
  const task = (await b.call('GET /state')).assignments[0].id;
  await b.refuse(400, 'invalid', `POST /assignments/${task}/submit`, { file_id: id, seconds: 1 });
});

test('materials: for everyone, for chosen students, or attached to a task', async () => {
  const { head, student } = await academy();
  const a = await student(head, '77010000002');
  const b = await student(head, '77010000003');
  const titles = async (who) => (await who.call('GET /state')).materials.map((m) => m.title).sort();
  const file = await head.upload(PDF, 'notes.pdf');
  await head.call('POST /materials', { title: 'All', url: 'https://quran.com' });
  const { id } = await head.call('POST /materials', { title: 'Hers', file_id: file.id, student_ids: [a.id] });
  assert.deepEqual([await titles(a), await titles(b)], [['All', 'Hers'], ['All']]); // prettier-ignore
  assert.equal((await a.raw(`GET /files/${file.id}`)).file.name, 'notes.pdf');
  await b.refuse(404, 'not_found', `GET /files/${file.id}`);
  await head.call('POST /homework', { title: 'Read it', due: '2026-01-10', student_ids: [b.id], material_ids: [id] });
  assert.deepEqual(await titles(b), ['All', 'Hers']);
  assert.equal((await b.raw(`GET /files/${file.id}`)).status, 200);
  for (const url of ['javascript:alert(1)', 'http://example.com', 'data:text/html,x', 'nonsense'])
    await head.refuse(400, 'invalid', 'POST /materials', { title: 'x', url });
  await head.refuse(400, 'invalid', 'POST /materials', { title: 'x' });
  await head.call(`PATCH /materials/${id}`, { student_ids: null });
  await head.call(`DELETE /materials/${id}`);
  assert.deepEqual(await titles(a), ['All']);
});

test('a material stays with a student in the archive when its list is changed', async () => {
  const { head, student } = await academy();
  const a = await student(head, '77010000002');
  const b = await student(head, '77010000003');
  const { id } = await head.call('POST /materials', { title: 'Notes', url: 'https://example.com/a', student_ids: [a.id, b.id] });
  await head.call(`POST /students/${b.id}/archive`);
  await head.call(`PATCH /materials/${id}`, { title: 'New name', student_ids: [a.id] });
  await head.call(`POST /students/${b.id}/restore`);
  assert.deepEqual((await head.call('GET /state')).materials[0].student_ids.sort(), [a.id, b.id].sort());
  assert.equal((await head.refuse(400, 'invalid', 'POST /materials', { title: 'x', url: '' })).field, 'url');
});

test('cleaning up removes files nobody refers to, and only those', async () => {
  const { head, student, clock, core, files, db } = await academy();
  const s = await student(head, '77010000002');
  await head.call('POST /homework', { title: 'Read', due: '2026-01-10', student_ids: [s.id] });
  const task = (await s.call('GET /state')).assignments[0].id;
  const lost = (await s.upload(WEBM)).id;
  const kept = (await s.upload(WEBM)).id;
  await s.call(`POST /assignments/${task}/submit`, { file_id: kept, seconds: 1 });
  const draft = (await head.upload(WEBM)).id;
  await head.call(`PUT /submissions/${(await head.call('GET /state')).queue[0].id}/draft`, { voice: { file_id: draft, seconds: 2 } });
  assert.equal(await core.cleanUp(), 0, 'a fresh upload may still be on its way into a task');
  clock.now += 2 * DAY;
  assert.equal(await core.cleanUp(), 1);
  assert.deepEqual([...files.kept.keys()].sort(), [kept, draft].sort());
  assert.equal(db.get('SELECT COUNT(*) AS n FROM files WHERE id = ?', lost).n, 0);
});

/* ───── bad input ───── */

test('nonsense in requests is refused politely, never with a crash', async () => {
  const { head, student } = await academy();
  const s = await student(head, '77010000002');
  const junk = [null, 5, 'x', [], {}, { name: 5 }, { name: 'x'.repeat(500) }, { slots: 'x' }, { slots: [[9, '10:00']] }, { slots: [[1, '25:00']] },
    { slots: [[1, '10:00'], [1, '10:00']] }, { program: 'magic' }, { name: 'A', program: 'tajweed', group_id: {} }, { group_id: 5 }, { class_id: 7 }, { student_ids: 'x' }, { people: [null] }, { starts_at: 1e20 }, { starts_at: NaN },
    { moments: [{}], verdict: 'ok' }, { marks: 5, verdict: 'ok' }, { ticks: [-1] }, { phone: 'call me' }, { login: {}, password: {} }, { token: {} }]; // prettier-ignore
  const lines = ['POST /students', `PATCH /students/${s.id}`, 'POST /groups', 'POST /homework', 'POST /materials', 'POST /lessons', 'POST /login', 'POST /invite',
    'POST /invite/accept', `POST /students/${s.id}/packages`, `PUT /students/${s.id}/passport`, 'PATCH /me', 'POST /password']; // prettier-ignore
  for (const line of lines)
    for (const body of junk) {
      const out = await head.raw(line, body);
      assert.ok(out.status < 500, `${line} ${JSON.stringify(body)}: ${out.status}`);
    }
});

test('the demo academy is complete, in both languages', async () => {
  for (const lang of ['ru', 'kk']) {
    const db = openDatabase(':memory:');
    const files = memoryFiles();
    const core = createCore({ db, files, passwords: fast, now: () => START });
    const logins = await seed({ db, files, passwords: fast, now: START, lang });
    for (const role of ['teacher', 'student']) {
      const { session } = await core.handle({ method: 'POST', path: '/login', body: { login: logins[role], password: DEMO_PASSWORD } });
      const { status, json } = await core.handle({ method: 'GET', path: '/state', token: session.token });
      assert.equal(status, 200);
      assert.equal(json.role, role);
      if (role === 'teacher') assert.deepEqual([json.students.length, json.queue.length], [6, 3]);
      else assert.ok(json.assignments.length === 4 && json.balance.left > 0 && json.lessons.some((l) => l.starts_at > START));
    }
  }
});
