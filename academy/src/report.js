/* The teacher's month: lessons, attendance, payments, and a table to keep. The head teacher may look at the whole academy. */
import {
  api,
  cap,
  clock,
  compact,
  dayOf,
  download,
  html,
  Icon,
  money,
  monthName,
  monthShort,
  t,
  useApp,
  useEffect,
  useState,
} from './lib.js';
import { Empty, Head } from './ui.js';
import { errorText } from './text.js';

const shift = (month, n) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 15)).toISOString().slice(0, 7);
};
const thousands = (n) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: n < 1e4 ? 1 : 0 }).format(n / 1000);
const sum = (list, key) => list.reduce((n, x) => n + x[key], 0);

/** Six columns, the chosen month the last and darkest one. */
const Bars = ({ title, months, field, text, short = text }) => {
  const most = Math.max(...months.map((m) => m[field]), 1);
  return html`
    <figure class="card glass bars-card">
      <figcaption class="h3">${title}</figcaption>
      <ol class="bars">
        ${months.map(
          (m, i) => html`
            <li key=${m.month} class=${i === months.length - 1 ? 'on' : ''} title=${`${cap(monthName(m.month))}: ${text(m[field])}`}>
              <span class="sr">${monthName(m.month)}: ${text(m[field])}</span>
              <b aria-hidden="true">${m[field] ? short(m[field]) : '0'}</b>
              <i aria-hidden="true" style=${{ '--h': m[field] / most }}></i>
              <small aria-hidden="true">${monthShort(m.month)}</small>
            </li>
          `,
        )}
      </ol>
    </figure>
  `;
};

/* Semicolons and the mark at the start: Excel in Kazakhstan opens such a file as a table right away. A name that begins
   like a formula is only a name */
const cell = (x) => {
  const s = String(x);
  return typeof x === 'number' ? s : `"${(/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`;
};
const table = (rows) => '\ufeff' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';

export const Report = () => {
  const s = useApp();
  const now = dayOf(clock()).slice(0, 7);
  const [month, setMonth] = useState(now);
  const [teacher, setTeacher] = useState(s.me.id);
  const [r, set] = useState(null);
  const [failed, fail] = useState(null);
  useEffect(() => {
    let live = true;
    api('GET', `/report?month=${month}&teacher=${teacher}`).then(
      (x) => live && (set(x), fail(null)),
      (err) => live && fail(err),
    );
    return () => (live = false);
  }, [month, teacher, s]);
  const others = (s.teachers ?? []).filter((x) => x.id !== s.me.id);
  const all = teacher === 'all';
  /* what is on the screen belongs to the month and the teacher chosen */
  const ready = r && !failed && r.month === month && r.teacher === teacher;
  const [income, unit] = compact(r?.months.at(-1).income ?? 0);
  const visits = r ? sum(r.students, 'here') + sum(r.students, 'missed') : 0;
  const columns = () => [
    ...(all ? [['teacher', t('Устаза', 'Ұстаз')]] : []),
    ['here', t('Была', 'Қатысты')],
    ['missed', t('Пропуск', 'Келмеді')],
    ['excused', t('Предупредила', 'Ескертті')],
    ['recordings', t('Записи', 'Жазба')],
    ['paid', t('Оплачено, ₸', 'Төленді, ₸')],
    ['left', t('Осталось сейчас', 'Қазір қалғаны')],
  ];
  /* whose table it is, in the name of the file: letters and digits only */
  const whose = all ? t('вся академия', 'бүкіл академия') : ((s.teachers ?? []).find((x) => x.id === teacher) ?? s.me).name;
  const save = () =>
    download(
      ['swadreef', month, ...(s.me.admin ? [whose.replace(/[^\p{L}\d]+/gu, '-').replace(/^-|-$/g, '')] : [])].join('-') + '.csv',
      table([
        [t('Ученица', 'Шәкірт'), ...columns().map(([, name]) => name)],
        ...r.students.map((x) => [x.name, ...columns().map(([k]) => x[k])]),
      ]),
      'text/csv;charset=utf-8',
    );
  return html`
    <${Head} title=${t('Отчёт за месяц', 'Бір айлық есеп')} lead=${t('Уроки, посещаемость и оплаты. Считается само.', 'Сабақтар, қатысу және төлемдер. Өзі есептеледі.')}>
      <button type="button" class="btn glassy" disabled=${!ready || !r.students.length} onClick=${save}><${Icon} name="download" /><span>${t('Таблица Excel', 'Excel кестесі')}</span></button>
    <//>
    <div class="filters">
      <div class="week-nav">
        <button type="button" class="round" aria-label=${t('Прошлый месяц', 'Өткен ай')} disabled=${month <= shift(now, -35)} onClick=${() => setMonth(shift(month, -1))}><${Icon} name="left" /></button>
        <b aria-live="polite">${cap(monthName(month))}</b>
        <button type="button" class="round" aria-label=${t('Следующий месяц', 'Келесі ай')} disabled=${month >= now} onClick=${() => setMonth(shift(month, 1))}><${Icon} name="right" /></button>
      </div>
      ${
        others.length > 0 &&
        html`<select class="input" aria-label=${t('Чьи ученицы', 'Кімнің шәкірттері')} value=${teacher} onChange=${(e) => setTeacher(e.target.value)}>
        <option value=${s.me.id} selected=${teacher === s.me.id}>${t('Мои ученицы', 'Менің шәкірттерім')}</option>
        <option value="all" selected=${all}>${t('Вся академия', 'Бүкіл академия')}</option>
        ${others.map((x) => html`<option key=${x.id} value=${x.id} selected=${teacher === x.id}>${x.name}</option>`)}
      </select>`
      }
    </div>
    ${failed && html`<${Empty} icon="repeat">${errorText(failed)}<//>`}
    ${
      r &&
      !failed &&
      html`
      <div class=${'report' + (ready ? '' : ' old')}>
        <div class="stats">
          <div class="card glass stat"><b class="big">${r.months.at(-1).lessons}</b><span>${t('проведено уроков', 'сабақ өтті')}</span></div>
          <div class="card glass stat"><b class="big">${visits ? html`${Math.round((sum(r.students, 'here') / visits) * 100)}<small>%</small>` : html`<span aria-hidden="true">-</span><span class="sr">${t('уроков не было', 'сабақ болған жоқ')}</span>`}</b><span>${t('посещаемость', 'қатысу')}</span></div>
          <div class="card glass stat"><b class="big">${sum(r.students, 'reviewed')}</b><span>${t('разобрано записей', 'жазба талданды')}</span></div>
          <div class="card glass stat"><b class="big">${income}${unit && html`<small> ${unit}</small>`}</b><span>${t('получено, ₸', 'түсті, ₸')}</span></div>
        </div>
        <div class="cols even">
          <${Bars} title=${t('Получено за полгода, тыс. ₸', 'Жарты жылда түскені, мың ₸')} months=${r.months} field="income" text=${money} short=${thousands} />
          <${Bars} title=${t('Проведено уроков', 'Өткен сабақтар')} months=${r.months} field="lessons" text=${String} />
        </div>
        ${
          r.students.length
            ? html`<div class="card glass table-box" role="region" aria-label=${t('Таблица по ученицам', 'Шәкірттер кестесі')} tabindex="0">
              <table>
                <thead><tr><th scope="col">${t('Ученица', 'Шәкірт')}</th>${columns().map(([k, name]) => html`<th key=${k} scope="col" class=${k === 'teacher' ? '' : 'n'}>${name}</th>`)}</tr></thead>
                <tbody>
                  ${r.students.map(
                    (x) => html`<tr key=${x.id}>
                      <th scope="row">${s.students.some((y) => y.id === x.id) ? html`<a href=${'#/students/' + x.id}>${x.name}</a>` : x.name}</th>
                      ${columns().map(([k]) => html`<td key=${k} class=${(k === 'teacher' ? '' : 'n') + (k === 'left' && x.left < 0 ? ' late' : '')}>${k === 'paid' ? money(x.paid).replace(/\D+₸$/, '') : x[k]}</td>`)}
                    </tr>`,
                  )}
                </tbody>
              </table>
            </div>`
            : html`<${Empty} icon="people">${t('Учениц пока нет.', 'Әзірге шәкірт жоқ.')}<//>`
        }
      </div>
    `
    }
  `;
};
