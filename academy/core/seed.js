/*
 * The demo academy: one teacher and six students, all invented, with a few weeks of lessons behind them.
 * The recordings are a soft melody made here, not anybody's voice.
 */
import { DAY, dateOf, HOUR, newId, occurrences } from './lib.js';

export const DEMO_PASSWORD = 'academy-demo';
const TEACHER = '77010000001';
const STUDENT = '77010000002';

/** A quiet melody as a WAV file: `seconds` long, 8 kHz mono. */
const melody = (seconds, shift = 0) => {
  const rate = 8000;
  const n = seconds * rate;
  const out = new DataView(new ArrayBuffer(44 + n * 2));
  const ascii = (at, s) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  ascii(0, 'RIFF');
  out.setUint32(4, 36 + n * 2, true);
  ascii(8, 'WAVEfmt ');
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, 1, true);
  out.setUint32(24, rate, true);
  out.setUint32(28, rate * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  ascii(36, 'data');
  out.setUint32(40, n * 2, true);
  const scale = [220, 247, 277, 330, 370, 330, 277, 247];
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const note = scale[(Math.floor(t / 0.8) + shift) % scale.length];
    const inNote = t % 0.8;
    const envelope = Math.min(1, inNote / 0.06) * Math.exp(-inNote * 2.6) * Math.min(1, (seconds - t) * 2);
    out.setInt16(44 + i * 2, 9000 * envelope * (Math.sin(2 * Math.PI * note * t) + 0.3 * Math.sin(4 * Math.PI * note * t)), true);
  }
  return new Uint8Array(out.buffer);
};

/** Fills an empty database. lang: 'ru' or 'kk', the language of names and tasks. Returns the two demo logins. */
export const seed = async ({ db, files, passwords, now, lang = 'ru' }) => {
  const t = (ru, kk) => (lang === 'kk' ? kk : ru);
  const password = await passwords.hash(DEMO_PASSWORD);
  const audio = async (owner, seconds, shift) => {
    const bytes = melody(seconds, shift);
    const id = newId();
    await files.put(id, bytes);
    db.run("INSERT INTO files VALUES (?, ?, 'demo.wav', 'audio/wav', ?, ?)", id, owner, bytes.length, now);
    return id;
  };

  db.run(
    "INSERT INTO users VALUES ('t1', 'teacher', 1, ?, ?, ?, ?, ?, NULL)",
    t('Сафия', 'Сафия'),
    TEACHER,
    TEACHER,
    password,
    now - 90 * DAY,
  );

  /* classes: weekly slots, then the lessons of the last three weeks as held. The last two hours are left to be marked */
  const until = now - 2 * HOUR;
  const klass = (id, kind, title, slots) =>
    db.run(
      "INSERT INTO classes VALUES (?, 't1', ?, ?, 'https://meet.example.com/academy', ?, ?, NULL)",
      id,
      kind,
      title,
      JSON.stringify(slots),
      until,
    );
  const today = new Date(now + 5 * HOUR).getUTCDay();
  /* a lesson today in two hours, so the first screen of the demo is alive at any time of day before 21:00 */
  const soon = Math.min(20, Math.max(9, new Date(now + 5 * HOUR).getUTCHours() + 2));
  const at = (h) => String(h).padStart(2, '0') + ':00';
  /* the weekend group moves over when those two hours would meet it */
  const weekend = at((today === 6 || today === 0) && soon <= 15 && soon + 1 >= 15 ? 18 : 15);
  klass('c1', 'solo', '', [
    [today, at(soon)],
    [(today + 3) % 7, '13:00'],
  ]);
  klass('c2', 'solo', '', [
    [(today + 1) % 7, '11:00'],
    [(today + 4) % 7, '11:00'],
  ]);
  klass('c3', 'group', t('Группа выходного дня', 'Демалыс күнгі топ'), [
    [6, weekend],
    [0, weekend],
  ]);
  klass('c4', 'solo', '', [
    [today, at(soon + 1)],
    [(today + 2) % 7, '18:00'],
  ]);

  const student = (id, name, phone, classId, program, passport, note = '', joined = true) => {
    const login = joined ? phone : null;
    db.run(
      "INSERT INTO users VALUES (?, 'student', 0, ?, ?, ?, ?, ?, NULL)",
      id,
      name,
      phone,
      login,
      joined ? password : null,
      now - 60 * DAY,
    );
    db.run("INSERT INTO students VALUES (?, 't1', ?, ?, ?, ?, ?)", id, classId, now - 60 * DAY, program, note, JSON.stringify(passport));
  };
  student(
    's1',
    t('Амина', 'Әмина'),
    STUDENT,
    'c1',
    'tajweed',
    { letters: 2, vowels: 2, madd: 1 },
    t('Удобнее после обеда. Стесняется читать вслух, хвалить чаще.', 'Түстен кейін ыңғайлы. Дауыстап оқуға ұялады, жиі мақтау керек.'),
  );
  student('s2', t('Мадина', 'Мәдина'), '77010000003', 'c2', 'tasheeh', { letters: 2, vowels: 2, madd: 2, ghunna: 2, qalqala: 1, noon: 1 });
  student('s3', t('Сабина', 'Сәбина'), '77010000004', 'c3', 'group', { letters: 1 });
  student('s4', t('Дана', 'Дана'), '77010000005', 'c3', 'group', { letters: 2, vowels: 2, madd: 2, ghunna: 1, qalqala: 1 });
  student('s5', t('Айша', 'Айша'), '77010000006', 'c4', 'individual', { letters: 2, vowels: 1 });
  student('s6', t('Зейнеп', 'Зейнеп'), '77010000007', 'c3', 'group', {}, '', false);

  const topics = [
    t('Буквы горла: ع и ح', 'Көмей әріптері: ع және ح'),
    t('Мадд: долгие гласные', 'Мәд: созылыңқы дауыстылар'),
    t('Повторение Фатихи', 'Фатиханы қайталау'),
    t('Сукун и соединение букв', 'Сукун және әріптерді қосу'),
  ];
  const held = { c1: ['s1'], c2: ['s2'], c3: ['s3', 's4'], c4: ['s5'] };
  for (const [classId, people] of Object.entries(held)) {
    const slots = JSON.parse(db.get('SELECT slots FROM classes WHERE id = ?', classId).slots);
    occurrences(slots, now - 21 * DAY, until).forEach((time, i) => {
      const id = newId();
      db.run("INSERT INTO lessons VALUES (?, ?, ?, ?, 'done', ?, 0)", id, classId, time, time, topics[i % topics.length]);
      for (const s of people) db.run("INSERT INTO attendance VALUES (?, ?, ?, NULL, '')", id, s, s === 's3' && i === 1 ? 'missed' : 'here');
    });
  }
  const pack = (s, lessons, amount, daysAgo) =>
    db.run('INSERT INTO packages VALUES (?, ?, ?, ?, ?, ?)', newId(), s, lessons, amount, dateOf(now - daysAgo * DAY), now - daysAgo * DAY);
  pack('s1', 8, 80000, 21);
  pack('s2', 8, 80000, 21);
  pack('s2', 8, 80000, 2);
  pack('s3', 8, 25000, 21);
  pack('s4', 8, 25000, 21);
  pack('s5', 6, 60000, 21);

  /* materials */
  const material = (id, title, url, file = null) =>
    db.run("INSERT INTO materials VALUES (?, 't1', ?, ?, ?, 1, ?)", id, title, file, url, now - 20 * DAY);
  material('m1', t('Медленное чтение: образец для повтора', 'Баяу оқу: қайталауға арналған үлгі'), '', await audio('t1', 16, 2));
  material('m2', t('Мусхаф с таджвидом онлайн', 'Тәжуидті мұсхаф онлайн'), 'https://quran.com/');

  /* homework: one to do, one waiting for the teacher, one reviewed, one to read again */
  const task = (title, steps, withAudio = 1, materials = []) => {
    const id = newId();
    db.run(
      "INSERT INTO homework VALUES (?, 't1', ?, ?, ?, ?, ?)",
      id,
      title,
      JSON.stringify(steps),
      withAudio,
      JSON.stringify(materials),
      now - 6 * DAY,
    );
    return id;
  };
  const give = (homework, s, status, dueIn, ticks = [], daysAgo = 2) => {
    const id = newId();
    db.run(
      'INSERT INTO assignments VALUES (?, ?, ?, ?, ?, ?, ?)',
      id,
      homework,
      s,
      dateOf(now + dueIn * DAY),
      status,
      JSON.stringify(ticks),
      now - daysAgo * DAY,
    );
    return id;
  };
  const sent = async (assignment, s, seconds, hoursAgo, note = '', review = null) =>
    db.run(
      'INSERT INTO submissions VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, NULL)',
      newId(),
      assignment,
      await audio(s, seconds, hoursAgo),
      seconds,
      note,
      now - hoursAgo * HOUR,
      review && JSON.stringify(review),
      review && now - (hoursAgo - 3) * HOUR,
    );

  const record = t('Записать чтение и отправить устазе', 'Оқуды жазып, ұстазға жіберу');
  const fatiha = task(
    t('Сура «Аль-Фатиха», аяты 1-4', '«Фатиха» сүресі, 1-4 аяттар'),
    [
      t('Послушать образец три раза', 'Үлгіні үш рет тыңдау'),
      t('Прочитать вслух по мусхафу пять раз', 'Мұсхафтан бес рет дауыстап оқу'),
      record,
    ],
    1,
    ['m1'],
  );
  const madd = task(t('Мадд в словах: страница 2 конспекта', 'Сөздердегі мәд: конспектінің 2-беті'), [
    t('Прочитать 12 слов с мадд', 'Мәді бар 12 сөзді оқу'),
    record,
  ]);
  const syllables = task(t('Буквы ج ح خ: слоги с огласовками', 'ج ح خ әріптері: харакатты буындар'), [
    t('Прочитать таблицу слогов', 'Буындар кестесін оқу'),
    record,
  ]);
  const ikhlas = task(t('Сура «Аль-Ихлас» целиком', '«Ықылас» сүресі толық'), [
    t('Прочитать вслух пять раз', 'Бес рет дауыстап оқу'),
    record,
  ]);
  const listen = task(t('Послушать образец перед сном', 'Ұйықтар алдында үлгіні тыңдау'), [t('Послушать два раза', 'Екі рет тыңдау')], 0, [
    'm1',
  ]);

  give(fatiha, 's1', 'new', 2, [0]);
  give(listen, 's1', 'new', 3, [], 1);
  await sent(give(madd, 's1', 'sent', 0, [0, 1], 4), 's1', 14, 5, t('Сомневаюсь в последнем слове', 'Соңғы сөзге күмәнім бар'));
  await sent(give(syllables, 's1', 'done', -5, [0, 1], 9), 's1', 18, 120, '', {
    marks: { letters: 'again', madd: 'ok', stops: 'ok' },
    moments: [
      { at: 4, mark: 'letters', text: t('ح мягче, без хрипа', 'ح жұмсақ, қырылсыз') },
      { at: 11, mark: null, text: t('Здесь отлично, так и держим', 'Мұнда тамаша, осылай жалғастырамыз') },
    ],
    comment: t(
      'МашаАллах, чтение стало увереннее. Букву ح произносим из середины горла: посмотрите её в 3D-модели и повторите слоги ещё раз.',
      'МашаАллаһ, оқуыңыз сенімдірек болды. ح әрпін көмейдің ортасынан айтамыз: оны 3D модельден қарап, буындарды тағы бір қайталаңыз.',
    ),
    voice: null,
    verdict: 'ok',
  });
  await sent(give(ikhlas, 's2', 'sent', 1, [0, 1]), 's2', 12, 8);
  await sent(give(syllables, 's3', 'sent', -1, [0, 1]), 's3', 16, 26);
  give(syllables, 's4', 'new', 1);
  give(fatiha, 's5', 'new', -1, [], 5);

  return { teacher: TEACHER, student: STUDENT };
};
