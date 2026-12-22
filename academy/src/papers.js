/* What goes on paper: certificates, and a page about a student's month for her family. Printed, or saved as PDF by the browser. */
import { api, cap, clock, DAY, dateLong, dateShort, dayOf, html, Icon, monthName, startOf, t, useApp, useEffect, useState } from './lib.js';
import { Empty, Head, Meter, Seg, Words } from './ui.js';
import { attendance, errorText, levels, passportPercent, programs, rules } from './text.js';
import { Mark } from './sign-in.js';
import { surah, surahName } from './quran.js';
import { ayahsText, knownText, minutesText } from './reading.js';

/** A list of certificates, each opens its page. children(c): what else can be done with one. */
export const Certificates = ({ list, children }) => html`
  <ul class="history">
    ${list.map(
      (c) => html`
        <li key=${c.id} data-certificate=${c.id}>
          <a class="history-text strong" href=${'#/certificate/' + c.id}><${Icon} name="award" /><span dir="auto">${c.title}</span></a>
          <span class="hint">${dateShort(startOf(c.issued_on))}</span>
          ${children?.(c)}
        </li>
      `,
    )}
  </ul>
`;

/* What has to be asked for: [answer, error] */
const useAnswer = (path, again) => {
  const [out, set] = useState([null, null]);
  useEffect(() => {
    let live = true;
    api('GET', path).then(
      (x) => live && set([x, null]),
      (err) => live && set([null, err]),
    );
    return () => (live = false);
  }, [path, again]);
  return out;
};
const Print = () =>
  html`<button type="button" class="btn" onClick=${() => print()}><${Icon} name="print" /><span>${t('Распечатать или PDF', 'Басып шығару немесе PDF')}</span></button>`;
const Brand = () => html`<p class="paper-brand"><${Mark} /><span><b>Swadreef</b> Academy</span></p>`;

export const Certificate = ({ id }) => {
  const s = useApp();
  const [c, failed] = useAnswer('/certificates/' + id);
  const back =
    s.role === 'teacher'
      ? c
        ? ['students/' + c.student_id, c.student]
        : ['students', t('Все ученицы', 'Барлық шәкірт')]
      : ['progress', t('Паспорт чтения', 'Оқу паспорты')];
  return html`
    <${Head} back=${back} title=${t('Сертификат', 'Сертификат')}>${c && html`<${Print} />`}<//>
    ${failed && html`<${Empty} icon="award">${errorText(failed)}<//>`}
    ${
      c &&
      html`<article class="paper certificate">
      <div class="frame">
        <${Brand} />
        <p class="arabic" lang="ar" dir="rtl">بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>
        <h2>${t('Сертификат', 'Сертификат')}</h2>
        <p>${t('Этот сертификат получает', 'Сертификат иесі')}</p>
        <p class="who" dir="auto">${c.student}</p>
        <p>${t('Пройдена тема', 'Меңгерген тақырыбы')}</p>
        <p class="what" dir="auto">${c.title}</p>
        ${c.note && html`<${Words} class="why" text=${c.note} />`}
        <dl>
          <div><dt>${t('Дата', 'Күні')}</dt><dd>${dateLong(startOf(c.issued_on))}</dd></div>
          <div><dt>${t('Устаза', 'Ұстаз')}</dt><dd>${c.teacher}</dd></div>
        </dl>
      </div>
    </article>`
    }
  `;
};

/* Everything the page says about one month, from the parts of the state both roles have */
const monthOf = (d, month) => {
  const inside = (ms) => dayOf(ms).startsWith(month);
  const lessons = d.lessons.filter((l) => l.mine && inside(l.starts_at));
  const recordings = d.assignments.flatMap((a) => a.recordings).filter((r) => inside(r.created_at));
  const days = d.reading.days.filter((x) => x.day.startsWith(month) && (x.minutes || x.active));
  return {
    lessons,
    here: lessons.filter((l) => l.mine === 'here').length,
    topics: [...new Set(lessons.filter((l) => l.mine === 'here' && l.topic).map((l) => l.topic))],
    tasks: d.assignments.filter((a) => a.status === 'done' && inside(a.done_at)).length,
    recordings: recordings.length,
    days: days.length,
    minutes: days.reduce((n, x) => n + x.minutes, 0),
  };
};

const Page = ({ who, program, passport, d, teacher, month, words }) => {
  const m = monthOf(d, month);
  const names = attendance();
  const row = (what, value) => html`<div><dt>${what}</dt><dd>${value}</dd></div>`;
  return html`
    <article class="paper summary">
      <header><${Brand} /><p>${cap(monthName(month))}</p></header>
      <h2>${who}</h2>
      <p class="hint">${programs()[program]}. ${t('Устаза: ', 'Ұстаз: ')}${teacher}</p>
      <div class="paper-cols">
        <section>
          <h3>${t('За месяц', 'Бір айда')}</h3>
          <dl class="facts">
            ${row(t('Уроков посещено', 'Қатысқан сабақ'), t(`${m.here} из ${m.lessons.length}`, `${m.here} / ${m.lessons.length}`))}
            ${row(t('Записей чтения', 'Оқу жазбасы'), m.recordings)}
            ${row(t('Заданий принято', 'Қабылданған тапсырма'), m.tasks)}
            ${row(t('Дней с чтением дома', 'Үйде оқыған күн'), m.days)}
            ${row(t('Чтение дома', 'Үйдегі оқу'), minutesText(m.minutes))}
          </dl>
          ${
            m.lessons.some((l) => l.mine !== 'here') &&
            html`<p class="hint">${m.lessons
              .filter((l) => l.mine !== 'here')
              .map((l) => `${dateShort(l.starts_at)}: ${names[l.mine].toLowerCase()}`)
              .join(', ')}</p>`
          }
        </section>
        <section>
          <h3>${t('Паспорт чтения', 'Оқу паспорты')}: ${passportPercent(passport)}%</h3>
          <${Meter} value=${passportPercent(passport)} label=${passportPercent(passport) + '%'} />
          <ul class="paper-list">
            ${rules().map(([id, name]) => html`<li key=${id}><span>${name}</span><b>${levels()[passport[id] ?? 0]}</b></li>`)}
          </ul>
        </section>
      </div>
      ${m.topics.length > 0 && html`<section><h3>${t('Темы уроков', 'Сабақ тақырыптары')}</h3><p dir="auto">${m.topics.join('; ')}</p></section>`}
      ${
        d.surahs.length > 0 &&
        html`<section>
        <h3>${t('Наизусть', 'Жатқа')}</h3>
        <p>${d.surahs.map((x) => surahName(x.surah) + (x.ayahs < surah(x.surah).ayahs ? ` (${ayahsText(x.ayahs)})` : '')).join(', ')}.</p>
        <p class="hint">${cap(knownText(d.surahs))}</p>
      </section>`
      }
      ${words.trim() && html`<section><h3>${t('Слово устазы', 'Ұстаздың сөзі')}</h3><${Words} text=${words.trim()} /></section>`}
    </article>
  `;
};

/** The page about a month. A student opens her own, the teacher that of any student and may add a few words. */
export const Summary = ({ id }) => {
  const s = useApp();
  const teacher = s.role === 'teacher';
  const now = dayOf(clock()).slice(0, 7);
  const before = dayOf(startOf(now + '-01') - DAY).slice(0, 7);
  const [month, setMonth] = useState(now);
  const [words, setWords] = useState('');
  const x = teacher ? s.students.find((y) => y.id === id) : null;
  return html`
    <${Head} back=${teacher ? (x ? ['students/' + x.id, x.name] : ['students', t('Все ученицы', 'Барлық шәкірт')]) : ['progress', t('Паспорт чтения', 'Оқу паспорты')]} title=${t('Отчёт за месяц', 'Бір айлық есеп')} lead=${teacher ? t('Одна страница для ученицы и её семьи.', 'Шәкірт пен оның отбасына арналған бір бет.') : t('Одна страница для вас и вашей семьи.', 'Өзіңізге және отбасыңызға арналған бір бет.')}>
      <${Print} />
    <//>
    <${Seg} label=${t('Месяц', 'Ай')} value=${month} onChange=${setMonth} options=${[
      [now, cap(monthName(now, false))],
      [before, cap(monthName(before, false))],
    ]} />
    ${
      teacher &&
      html`<div class="field no-print narrow">
      <label for="words">${t('Несколько слов от вас', 'Сізден бірнеше сөз')} <small>${t('необязательно, не сохраняется', 'міндетті емес, сақталмайды')}</small></label>
      <textarea class="input" id="words" rows="3" maxlength="800" value=${words} onInput=${(e) => setWords(e.target.value)}></textarea>
    </div>`
    }
    ${
      teacher
        ? x
          ? html`<${OfStudent} key=${x.id} s=${s} x=${x} month=${month} words=${words} />`
          : html`<${Empty} icon="people">${t('Такой ученицы нет.', 'Мұндай шәкірт жоқ.')}<//>`
        : html`<${Page} who=${s.me.name} program=${s.me.program} passport=${s.passport} d=${s} teacher=${s.teacher.name} month=${month} words="" />`
    }
  `;
};
const OfStudent = ({ s, x, month, words }) => {
  const [d, failed] = useAnswer('/students/' + x.id, s);
  if (failed) return html`<${Empty} icon="repeat">${errorText(failed)}<//>`;
  return (
    d &&
    html`<${Page} who=${x.name} program=${x.program} passport=${x.passport} d=${d} teacher=${s.me.name} month=${month} words=${words} />`
  );
};
