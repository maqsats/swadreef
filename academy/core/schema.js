/*
 * The academy's database. SQLite, one file. Times are milliseconds since 1970 (UTC); dates without a time
 * ("due", "paid_on") are 'YYYY-MM-DD' in Astana. Lists and small records that are only ever read whole are JSON text.
 *
 * MIGRATIONS only grows: a new entry takes a database from version n to n + 1. Never edit an entry that has shipped.
 */
export const MIGRATIONS = [
  `
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('teacher', 'student')),
    admin INTEGER NOT NULL DEFAULT 0,          -- a teacher who can add other teachers
    name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',            -- digits only, country code first
    login TEXT UNIQUE,                         -- phone digits or email; empty until the invitation is accepted
    password TEXT,
    created_at INTEGER NOT NULL,
    archived_at INTEGER
  );
  CREATE TABLE sessions (
    id TEXT PRIMARY KEY,                       -- hash of the cookie, so a leaked database opens no account
    user_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    seen_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );
  CREATE INDEX sessions_user ON sessions (user_id);
  CREATE TABLE invites (
    id TEXT PRIMARY KEY,                       -- hash of the token in the link
    user_id TEXT NOT NULL UNIQUE REFERENCES users ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE attempts (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    until INTEGER NOT NULL
  );

  CREATE TABLE classes (                       -- who studies together: one student, or a group
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL REFERENCES users,
    kind TEXT NOT NULL CHECK (kind IN ('solo', 'group')),
    title TEXT NOT NULL DEFAULT '',
    meet_url TEXT NOT NULL DEFAULT '',
    slots TEXT NOT NULL DEFAULT '[]',          -- [[weekday 0-6 (0 = Sunday), 'HH:MM'], ...]
    generated_to INTEGER NOT NULL,             -- lessons exist up to this time
    archived_at INTEGER
  );
  CREATE INDEX classes_teacher ON classes (teacher_id);
  CREATE TABLE students (
    user_id TEXT PRIMARY KEY REFERENCES users ON DELETE CASCADE,
    teacher_id TEXT NOT NULL REFERENCES users,
    class_id TEXT NOT NULL REFERENCES classes,
    class_since INTEGER NOT NULL,              -- when she came to this class: earlier lessons were without her
    program TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',             -- seen by the teacher only
    passport TEXT NOT NULL DEFAULT '{}'        -- { rule id: 0 | 1 | 2 }
  );
  CREATE INDEX students_teacher ON students (teacher_id);
  CREATE INDEX students_class ON students (class_id);

  CREATE TABLE lessons (
    id TEXT PRIMARY KEY,
    class_id TEXT NOT NULL REFERENCES classes,
    planned_at INTEGER NOT NULL,               -- the time from the schedule; stays when the lesson is moved
    starts_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'done', 'cancelled')),
    topic TEXT NOT NULL DEFAULT '',
    extra INTEGER NOT NULL DEFAULT 0,          -- added by hand, not from the schedule
    UNIQUE (class_id, planned_at)
  );
  CREATE INDEX lessons_time ON lessons (class_id, starts_at);
  CREATE TABLE attendance (
    lesson_id TEXT NOT NULL REFERENCES lessons ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    status TEXT CHECK (status IN ('here', 'missed', 'excused')), -- empty: hers, but not marked yet
    away_at INTEGER,                           -- when the student said she cannot come
    away_note TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (lesson_id, student_id)
  );
  CREATE INDEX attendance_student ON attendance (student_id);
  CREATE TABLE packages (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    lessons INTEGER NOT NULL,
    amount INTEGER NOT NULL DEFAULT 0,         -- tenge
    paid_on TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX packages_student ON packages (student_id);

  CREATE TABLE files (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    size INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE materials (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    title TEXT NOT NULL,
    file_id TEXT REFERENCES files,
    url TEXT NOT NULL DEFAULT '',
    everyone INTEGER NOT NULL DEFAULT 1,       -- 0: only the students in material_students
    created_at INTEGER NOT NULL
  );
  CREATE TABLE material_students (
    material_id TEXT NOT NULL REFERENCES materials ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    PRIMARY KEY (material_id, student_id)
  );

  CREATE TABLE homework (                      -- the text of a task, shared by everyone who got it
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    title TEXT NOT NULL,
    steps TEXT NOT NULL DEFAULT '[]',
    audio INTEGER NOT NULL DEFAULT 1,          -- a recording is expected
    materials TEXT NOT NULL DEFAULT '[]',      -- material ids
    created_at INTEGER NOT NULL
  );
  CREATE TABLE assignments (                   -- one student's copy
    id TEXT PRIMARY KEY,
    homework_id TEXT NOT NULL REFERENCES homework ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    due TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'sent', 'redo', 'done')),
    ticks TEXT NOT NULL DEFAULT '[]',          -- indexes of the steps already done
    created_at INTEGER NOT NULL,
    UNIQUE (homework_id, student_id)
  );
  CREATE INDEX assignments_student ON assignments (student_id, status);
  CREATE TABLE submissions (
    id TEXT PRIMARY KEY,
    assignment_id TEXT NOT NULL REFERENCES assignments ON DELETE CASCADE,
    file_id TEXT NOT NULL REFERENCES files,
    seconds INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    draft TEXT,                                -- the teacher's unfinished review
    review TEXT,                               -- { marks, moments, comment, voice, verdict }
    reviewed_at INTEGER,
    seen_at INTEGER                            -- when the student opened the review
  );
  CREATE INDEX submissions_assignment ON submissions (assignment_id);
  `,
  `
  CREATE TABLE reading (                       -- the diary: one row for each day she did something
    student_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    day TEXT NOT NULL,
    minutes INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 0,         -- she sent a recording, finished a task or repeated a surah
    note TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (student_id, day)
  ) WITHOUT ROWID;
  INSERT INTO reading (student_id, day, active)
    SELECT DISTINCT a.student_id, date(s.created_at / 1000 + 18000, 'unixepoch'), 1
    FROM submissions s JOIN assignments a ON a.id = s.assignment_id;
  CREATE TABLE surahs (                        -- what she knows by heart
    student_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    surah INTEGER NOT NULL,
    ayahs INTEGER NOT NULL,                    -- so many from its beginning
    heard INTEGER NOT NULL,                    -- so many of them the teacher has accepted
    step INTEGER NOT NULL,                     -- how far the pauses between repetitions have grown
    next_on TEXT NOT NULL,
    PRIMARY KEY (student_id, surah)
  ) WITHOUT ROWID;
  ALTER TABLE students ADD COLUMN goal INTEGER NOT NULL DEFAULT 15;      -- minutes of reading a day
  ALTER TABLE students ADD COLUMN letters TEXT NOT NULL DEFAULT '{}';    -- the trainer: { letter: 0-3 }
  ALTER TABLE assignments ADD COLUMN done_at INTEGER;
  UPDATE assignments SET done_at = COALESCE((SELECT MAX(s.reviewed_at) FROM submissions s WHERE s.assignment_id = assignments.id), created_at)
    WHERE status = 'done';
  ALTER TABLE attendance ADD COLUMN wishes TEXT NOT NULL DEFAULT '[]';   -- other times she asks for
  ALTER TABLE attendance ADD COLUMN refused_at INTEGER;                  -- none of them suits the teacher
  ALTER TABLE users ADD COLUMN calendar TEXT;                            -- the secret in the address of her calendar
  CREATE UNIQUE INDEX users_calendar ON users (calendar);

  CREATE TABLE news (
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    class_id TEXT REFERENCES classes,          -- empty: for all her students
    text TEXT NOT NULL,
    until TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX news_teacher ON news (teacher_id, until);
  CREATE TABLE news_seen (
    news_id TEXT NOT NULL REFERENCES news ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    seen_at INTEGER NOT NULL,
    PRIMARY KEY (news_id, student_id)
  ) WITHOUT ROWID;
  CREATE TABLE breaks (                        -- days without lessons, both ends included
    id TEXT PRIMARY KEY,
    teacher_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    first TEXT NOT NULL,
    last TEXT NOT NULL,
    news_id TEXT REFERENCES news ON DELETE SET NULL, -- what her students were told about it
    created_at INTEGER NOT NULL
  );
  CREATE INDEX breaks_teacher ON breaks (teacher_id, last);
  ALTER TABLE lessons ADD COLUMN break_id TEXT REFERENCES breaks; -- it was cancelled together with others
  CREATE TABLE certificates (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES users ON DELETE CASCADE,
    teacher_id TEXT NOT NULL REFERENCES users,
    title TEXT NOT NULL,
    note TEXT NOT NULL,
    issued_on TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX certificates_student ON certificates (student_id);
  `,
];

/** The version of a database that already has something in it and is about to be changed by this program, or 0. */
export const outdated = (db) => {
  const { user_version: from } = db.get('PRAGMA user_version');
  return from < MIGRATIONS.length ? from : 0;
};
export const migrate = (db) => {
  db.exec('PRAGMA foreign_keys = ON');
  const from = db.get('PRAGMA user_version').user_version;
  if (from > MIGRATIONS.length) throw new Error(`The database is newer (version ${from}) than this program (${MIGRATIONS.length})`);
  for (let v = from; v < MIGRATIONS.length; v++)
    db.tx(() => {
      db.exec(MIGRATIONS[v]);
      db.exec(`PRAGMA user_version = ${v + 1}`);
    });
};
