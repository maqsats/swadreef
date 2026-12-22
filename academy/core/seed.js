/*
 * The demo academy: one teacher and six students, all invented, with three months of lessons behind them.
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
    "INSERT INTO users (id, role, admin, name, phone, login, password, created_at) VALUES ('t1', 'teacher', 1, ?, ?, ?, ?, ?)",
    t('Сафия', 'Сафия'),
    TEACHER,
    TEACHER,
    password,
    now - 90 * DAY,
  );

  /* classes: weekly slots, then the lessons of the last months as held. The last two hours are left to be marked */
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
      "INSERT INTO users (id, role, name, phone, login, password, created_at) VALUES (?, 'student', ?, ?, ?, ?, ?)",
      id,
      name,
      phone,
      login,
      joined ? password : null,
      now - 85 * DAY,
    );
    db.run(
      "INSERT INTO students (user_id, teacher_id, class_id, class_since, program, note, passport) VALUES (?, 't1', ?, ?, ?, ?, ?)",
      id,
      classId,
      now - 85 * DAY,
      program,
      note,
      JSON.stringify(passport),
    );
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
  const before = {}; // lessons of the months before, paid and done
  for (const [classId, people] of Object.entries(held)) {
    const slots = JSON.parse(db.get('SELECT slots FROM classes WHERE id = ?', classId).slots);
    const times = occurrences(slots, now - 80 * DAY, until);
    times.forEach((time, i) => {
      const id = newId();
      db.run(
        "INSERT INTO lessons (id, class_id, planned_at, starts_at, status, topic) VALUES (?, ?, ?, ?, 'done', ?)",
        id,
        classId,
        time,
        time,
        topics[i % topics.length],
      );
      for (const s of people)
        db.run(
          'INSERT INTO attendance (lesson_id, student_id, status) VALUES (?, ?, ?)',
          id,
          s,
          s === 's3' && i === times.length - 5 ? 'missed' : 'here',
        );
      if (time < now - 21 * DAY) for (const s of people) (before[s] ??= []).push(time);
    });
  }
  const pack = (s, lessons, amount, daysAgo) =>
    db.run('INSERT INTO packages VALUES (?, ?, ?, ?, ?, ?)', newId(), s, lessons, amount, dateOf(now - daysAgo * DAY), now - daysAgo * DAY);
  for (const [s, times] of Object.entries(before)) {
    const price = { s3: 3125, s4: 3125 }[s] ?? 10000;
    for (let i = 0; i < times.length; i += 8) {
      const lessons = Math.min(8, times.length - i);
      pack(s, lessons, lessons * price, Math.round((now - times[i]) / DAY));
    }
  }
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
      'INSERT INTO assignments (id, homework_id, student_id, due, status, ticks, created_at, done_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      id,
      homework,
      s,
      dateOf(now + dueIn * DAY),
      status,
      JSON.stringify(ticks),
      now - daysAgo * DAY,
      status === 'done' ? now + dueIn * DAY : null,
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

  /* between lessons: ten days in a row for one, now and then for another */
  const day = (n) => dateOf(now + n * DAY);
  const read = (s, ago, minutes, note = '') =>
    db.run('INSERT INTO reading (student_id, day, minutes, note) VALUES (?, ?, ?, ?)', s, day(-ago), minutes, note);
  const about = [
    t('Аль-Фатиха, 5 раз', 'Фатиха, 5 рет'),
    t('Конспект, страница 2', 'Конспект, 2-бет'),
    '',
    t('Аль-Мульк, медленно', 'Мүлік, баяу'),
    '',
  ];
  [20, 15, 10, 25, 15, 20, 30, 15, 10, 15, 0, 20, 15, 0, 0, 10, 20, 15, 25, 0, 15, 20, 0, 15, 10, 30, 15].forEach(
    (minutes, i) => minutes && read('s1', i + 1, minutes, about[i % about.length]),
  );
  [0, 10, 0, 0, 15, 20, 0, 0, 10].forEach((minutes, i) => minutes && read('s2', i + 1, minutes));
  const knows = (s, surah, ayahs, heard, step, next) =>
    db.run('INSERT INTO surahs VALUES (?, ?, ?, ?, ?, ?)', s, surah, ayahs, heard, step, day(next));
  knows('s1', 1, 7, 7, 4, 12);
  knows('s1', 112, 4, 4, 3, 0);
  knows('s1', 113, 5, 5, 2, 3);
  knows('s1', 114, 6, 0, 1, 0);
  knows('s1', 67, 10, 5, 0, 1);
  knows('s2', 1, 7, 7, 5, 30);
  knows('s2', 36, 40, 40, 2, 2);
  db.run('UPDATE students SET letters = ? WHERE user_id = ?', JSON.stringify({ alif: 3, ba: 3, ta: 3, tha: 1, jeem: 2, hah: 0, khah: 1, dal: 3, dhal: 0, ra: 3, ain: 0, ghain: 1, meem: 3, noon: 3 }), 's1'); // prettier-ignore

  /* one lesson of the coming days she asks to move; everybody is told about the open lesson */
  const c2 = db.get("SELECT * FROM classes WHERE id = 'c2'");
  const [ask] = occurrences(JSON.parse(c2.slots), now + 30 * HOUR, now + 9 * DAY);
  db.run('INSERT INTO lessons (id, class_id, planned_at, starts_at) VALUES (?, ?, ?, ?)', 'ask', 'c2', ask, ask);
  db.run(
    'INSERT INTO attendance (lesson_id, student_id, away_at, away_note, wishes) VALUES (?, ?, ?, ?, ?)',
    'ask',
    's2',
    now - 3 * HOUR,
    t('В этот день еду к родителям', 'Бұл күні ата-анама барамын'),
    JSON.stringify([ask + DAY, ask + DAY + 7 * HOUR]),
  );
  db.run(
    "INSERT INTO news (id, teacher_id, text, until, created_at) VALUES ('n1', 't1', ?, ?, ?)",
    t(
      'В последнюю субботу месяца открытый урок для всех: читаем вместе и разбираем остановки. Приходите с вопросами!',
      'Айдың соңғы сенбісінде баршаға ашық сабақ: бірге оқып, тоқтау ережелерін талдаймыз. Сұрақтарыңызбен келіңіз!',
    ),
    day(7),
    now - 20 * HOUR,
  );
  db.run("INSERT INTO news_seen VALUES ('n1', 's4', ?)", now - 10 * HOUR);
  db.run(
    "INSERT INTO certificates (id, student_id, teacher_id, title, note, issued_on, created_at) VALUES ('d1', 's1', 't1', ?, ?, ?, ?)",
    t('Буквы и огласовки', 'Әріптер мен харакаттар'),
    t('За уверенное чтение букв с огласовками и старание.', 'Әріптерді харакатпен сенімді оқығаны және ыждағаты үшін.'),
    day(-12),
    now - 12 * DAY,
  );

  return { teacher: TEACHER, student: STUDENT };
};
