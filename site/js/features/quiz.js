/* Level tests: choose a test, answer ten questions one at a time, see the result. State lives in the 'quiz' store slice. */
import { lessons } from '../content/lessons.js';
import { programLabels, programs } from '../content/programs.js';
import { quizLabels, quizResultMessage, tests } from '../content/quiz.js';
import { waLink } from '../content/site.js';
import { get, set } from '../store.js';
import { $, btn, esc, icon, say, to } from '../ui.js';

const COUNT = 10;
const IDK = 9; // "I don't know": counts as wrong

/* ───── State ───── */

/** step: -1 choosing a test, 0..9 a question, 10 the result. Answers are always a prefix: you cannot skip ahead. */
const read = () => {
  const s = get('quiz', {});
  if (!Number.isInteger(s.test) || s.test < 0 || s.test >= tests().length) return { test: -1, step: -1, answers: [] };
  const answers = [];
  for (const a of Array.isArray(s.answers) ? s.answers : []) {
    if (!Number.isInteger(a) || a < 0 || a > IDK || answers.length === COUNT) break;
    answers.push(a);
  }
  const step = Number.isInteger(s.step) ? s.step : 0;
  return { test: s.test, answers, step: Math.max(0, Math.min(step, answers.length)) };
};

// The home page reads `done` to offer "see my result".
const write = (s) => set('quiz', { ...s, done: s.step === COUNT });

export const scoreOf = (test, answers) => test.questions.filter((q, i) => answers[i] === q.correct).length;

export const levelOf = (test, score) => test.levels.reduce((best, l) => (l.minScore <= score ? l : best), test.levels[0]);

/** Lessons of the wrong answers: distinct, in order of first appearance, questions without a lesson skipped. */
const weakLessons = (test, answers) => {
  const ids = [];
  test.questions.forEach((q, i) => {
    if (answers[i] !== q.correct && q.lesson && !ids.includes(q.lesson.to)) ids.push(q.lesson.to);
  });
  return ids.map((id) => lessons().find((l) => l.id === id)).filter(Boolean);
};

/* ───── Markup ───── */

const chooseHtml = () => {
  const L = quizLabels();
  return `<ul class="quiz-tests">${tests()
    .map(
      (x, i) =>
        `<li class="card quiz-test${i ? ' peach' : ''}"><span class="quiz-art" lang="ar" dir="rtl" aria-hidden="true">${x.cardAr}</span><h2>${esc(x.name)}</h2><p>${esc(x.description)}</p><div><button type="button" class="btn" data-pick="${i}" aria-label="${esc(`${L.start}: ${x.name}`)}"><span>${L.start}</span>${icon('arrow', 'arrow')}</button></div></li>`,
    )
    .join('')}</ul><p class="small muted center quiz-note">${L.choose.note}</p>`;
};

const sampleHtml = (q) => {
  if (!q.ar) return '';
  const at = q.highlight ? q.ar.indexOf(q.highlight) : -1;
  const body = at < 0 ? esc(q.ar) : `${esc(q.ar.slice(0, at))}<mark>${esc(q.highlight)}</mark>${esc(q.ar.slice(at + q.highlight.length))}`;
  /* One or two letters on their own are shown larger than a word or an ayah */
  return `<p class="quiz-sample${q.ar.length <= 3 ? ' solo' : ''}" lang="ar" dir="rtl">${body}</p>`;
};

const optionHtml = (q, k, answered) => {
  const done = answered !== undefined;
  const state = !done ? '' : k === q.correct ? ' is-right' : k === answered ? ' is-wrong' : '';
  const mark = state === ' is-right' ? icon('check') : state === ' is-wrong' ? icon('close') : '';
  const text = q.optionsAr ? `<span class="quiz-opt-ar" lang="ar" dir="rtl">${esc(q.options[k])}</span>` : esc(q.options[k]);
  const lock = done ? ` aria-disabled="true" aria-pressed="${k === answered}"` : '';
  return `<button type="button" class="quiz-opt${state}" data-answer="${k}"${lock}><span class="quiz-mark" aria-hidden="true">${mark}</span><span>${text}</span></button>`;
};

const barHtml = (step, answered) =>
  `<div class="quiz-bar" aria-hidden="true">${Array.from({ length: COUNT }, (_, i) => {
    const cls = i < step || (i === step && answered) ? ' class="done"' : i === step ? ' class="now"' : '';
    return `<i${cls}></i>`;
  }).join('')}</div>`;

const questionHtml = (s) => {
  const L = quizLabels();
  const test = tests()[s.test];
  const q = test.questions[s.step];
  const answered = s.answers[s.step];
  const done = answered !== undefined;
  const feedback = done
    ? `<div class="note-box quiz-feedback${answered === q.correct ? ' is-right' : ''}"><p><b>${answered === q.correct ? L.right : L.wrong}</b> ${esc(q.explanation)}</p></div><div><button type="button" class="btn" data-act="next"><span>${s.step === COUNT - 1 ? L.finish : L.next}</span>${icon('arrow', 'arrow')}</button></div>`
    : '';
  return `<div class="card quiz-q"><div class="quiz-meta"><span>${esc(test.name)}</span><span id="quiz-count">${L.progress(s.step + 1)}</span></div>${barHtml(s.step, done)}<h2 id="quiz-h" tabindex="-1" aria-describedby="quiz-count">${esc(q.question)}</h2>${sampleHtml(q)}<div class="quiz-options" role="group" aria-labelledby="quiz-h">${q.options.map((_, k) => optionHtml(q, k, answered)).join('')}${done ? '' : `<button type="button" class="chip quiz-idk" data-answer="${IDK}">${L.idk}</button>`}</div>${feedback}<div class="quiz-foot">${s.step ? `<button type="button" class="quiz-text" data-act="prev">${icon('back')}<span>${L.prev}</span></button>` : '<span></span>'}<button type="button" class="quiz-text" data-act="change">${L.change}</button></div></div>`;
};

const resultHtml = (s) => {
  const R = quizLabels().result;
  const test = tests()[s.test];
  const score = scoreOf(test, s.answers);
  const level = levelOf(test, score);
  const program = programs().find((p) => p.id === level.program.to);
  const weak = weakLessons(test, s.answers);
  const message = quizResultMessage({ testName: test.name, score, levelTitle: level.title, weakTopics: weak.map((l) => l.name) });
  const dots = Array.from({ length: COUNT }, (_, i) => `<i${i < score ? ' class="on"' : ''}></i>`).join('');
  const prog = program
    ? `<div class="card lilac quiz-prog"><span class="prog-ar" lang="ar" aria-hidden="true">${program.ar}</span><h3>${to(program.id, esc(program.name))}</h3><p>${program.who}</p><div class="actions">${btn(program.id, R.about, { kind: 'ghost', arrow: true })}${btn('contact', programLabels().signup, { arrow: true, 'data-prefill': JSON.stringify(program.prefill) })}</div></div>`
    : '';
  const repeat = weak.length
    ? `<div class="stack" style="--gap:.9rem"><h3>${R.repeatTitle}</h3><ul class="chips">${weak.map((l) => `<li>${to(l.id, esc(l.name), { class: 'chip' })}</li>`).join('')}</ul></div>`
    : '';
  return `<div class="quiz-result"><div class="card quiz-score"><p class="eyebrow">${esc(test.name)}</p><div class="quiz-num"><p><b>${score}</b> <span>${R.outOf}</span></p><div class="quiz-dots" aria-hidden="true">${dots}</div></div><h2 id="quiz-h" tabindex="-1">${esc(level.title)}</h2><p class="lead">${esc(level.text)}</p></div>${prog}<div class="quiz-rest">${repeat}<p class="note-box lilac">${R.disclaimer}</p><div class="actions">${btn({ href: waLink(message) }, R.send, { lead: 'whatsapp' })}<button type="button" class="btn ghost" data-act="change">${R.another}</button></div></div></div>`;
};

const innerHtml = (s) => (s.step < 0 ? chooseHtml() : s.step >= COUNT ? resultHtml(s) : questionHtml(s));

/** Markup of the quiz for the current state. Wrapped in a container that never changes, so it can be re-rendered in place. */
export const quizHtml = () => `<div class="level-test" data-quiz data-reveal>${innerHtml(read())}</div>`;

/* ───── Behaviour ───── */

export const mountQuiz = (root, signal) => {
  const box = $('[data-quiz]', root);
  if (!box) return;

  const render = (focus, { bring = false } = {}) => {
    box.innerHTML = innerHtml(read());
    if (bring) {
      const top = box.getBoundingClientRect().top;
      if (top < 0 || top > innerHeight * 0.4) box.scrollIntoView({ block: 'start' });
    }
    $(focus, box)?.focus({ preventScroll: focus !== '[data-act="next"]' });
  };

  const go = (s, step) => {
    write({ ...s, step });
    render('#quiz-h', { bring: true });
    if (step === COUNT) {
      const test = tests()[s.test];
      const score = scoreOf(test, s.answers);
      say(`${score} ${quizLabels().result.outOf}. ${levelOf(test, score).title}`);
    }
  };

  const answer = (s, k) => {
    if (s.test < 0 || s.step >= COUNT || s.answers.length !== s.step) return;
    const q = tests()[s.test].questions[s.step];
    if (!(k === IDK || (k >= 0 && k < q.options.length))) return;
    write({ ...s, answers: [...s.answers, k] });
    render('[data-act="next"]');
    const L = quizLabels();
    say(`${k === q.correct ? L.right : L.wrong} ${q.explanation}`);
  };

  box.addEventListener(
    'click',
    (e) => {
      const el = e.target.closest('button');
      if (!el || !box.contains(el)) return;
      const s = read();
      const act = el.dataset.act;
      if (el.dataset.pick !== undefined) {
        const i = Number(el.dataset.pick);
        if (i >= 0 && i < tests().length) {
          write({ test: i, step: 0, answers: [] });
          render('#quiz-h', { bring: true });
        }
      } else if (el.dataset.answer !== undefined) answer(s, Number(el.dataset.answer));
      else if (act === 'next' && s.answers.length > s.step) go(s, s.step + 1);
      else if (act === 'prev' && s.step > 0) go(s, s.step - 1);
      else if (act === 'change') {
        write({ test: -1, step: -1, answers: [] });
        render('[data-pick]', { bring: true });
      }
    },
    { signal },
  );
};
