/* One lesson example (ten routes): the lesson body rendered from its typed blocks, then the way to the next lesson. */
import { labels, lessonGroups, lessons } from '../content/lessons.js';
import { nunLetterMap } from '../content/rules.js';
import { topicNav } from '../content/shell.js';
import { lessonById, testTeaser } from '../parts.js';
import { $$, esc, icon, pageHead, section, to } from '../ui.js';
import { headWord } from '../features/head.js';
import { hue } from '../features/tones.js';
import { letterMapHtml, mountLetterMap } from '../features/letter-map.js';
import { makhrajViewerHtml, mountMakhrajViewer } from '../features/makhraj-viewer.js';

/* ───── Arabic inside sentences ───── */

const AR = '[\\u0600-\\u06FF\\u0750-\\u077F\\u08A0-\\u08FF\\uFB50-\\uFDFF\\uFE70-\\uFEFF]+';
const AR_RUN = new RegExp(`${AR}(?:\\s+${AR})*`, 'g');

/** Wraps bare Arabic inside Russian or Kazakh text in <span lang="ar">, so it gets the Arabic face and size. Existing spans stay. */
const arText = (html) => {
  let inAr = 0;
  return String(html)
    .split(/(<[^>]+>)/)
    .map((part) => {
      if (part.startsWith('<')) {
        if (/^<span[^>]*lang="ar"/.test(part)) inAr = 1;
        else if (part === '</span>') inAr = 0;
        return part;
      }
      return inAr ? part : part.replace(AR_RUN, (m) => `<span lang="ar" dir="rtl">${m}</span>`);
    })
    .join('');
};

const isArabic = (s) => new RegExp(`^${AR}$`).test(String(s).replace(/\s+/g, ''));

/** "Коран, 1:2" */
const ref = (r) => `<cite class="lsn-ref">${labels().quran}, ${r}</cite>`;

/** Arabic letters or signs written with spaces, one span each so they get even spacing. */
const arPieces = (text) =>
  String(text)
    .split(/\s+/)
    .filter(Boolean)
    .map((x) => `<span>${x}</span>`)
    .join('');

/* ───── Blocks ───── */

const summaryBlock = (b) =>
  `<div class="split lean lsn-plain"><h2 data-reveal>${labels().plainWords}</h2>` +
  `<p class="lsn-say" data-reveal style="--i:1">${arText(b.text)}</p></div>`;

const arP = (cls, text) => `<p class="${cls}" lang="ar" dir="rtl">${text}</p>`;

/* Madd length: solid bars for the counts always held, lighter bars for the counts that may be added. */
const beats = ({ base, extra }) =>
  `<span class="beats" aria-hidden="true">${'<i></i>'.repeat(base)}${'<i class="more"></i>'.repeat(extra)}</span>`;

const ruleExample = (x) => `<li><p class="quran" lang="ar" dir="rtl">${x.ar}</p><p class="small">${arText(x.note)}</p>${ref(x.ref)}</li>`;

const ruleCard = (r, k) => {
  const num = `<span class="rule-num">${String(k + 1).padStart(2, '0')}</span>`;
  const keys = r.letters ? arP('rule-keys', arPieces(r.letters)) : '';
  const gist = `<p class="rule-gist">${r.beats ? beats(r.beats) : ''}<span>${r.gist}</span></p>`;
  return [
    `<li class="card rule ${hue(r.tone)}" data-reveal style="--i:${k % 3}">`,
    `<div class="rule-art">${num}${arP('rule-ar', r.ar)}${keys}</div>`,
    `<div class="rule-body"><h3>${r.name}</h3>${gist}<p>${arText(r.text)}</p></div>`,
    `<ul class="rule-ex">${r.examples.map(ruleExample).join('')}</ul></li>`,
  ].join('');
};

const cols = (n) => (n % 3 === 0 || n === 5 ? 'c3' : '');

const rulesBlock = (b) => `<ol class="grid ${cols(b.items.length)} rules">${b.items.map(ruleCard).join('')}</ol>`;

const letterCard = (x, k) =>
  `<li class="card" data-reveal style="--i:${k}"><span class="glyph" lang="ar">${x.ar}</span>` +
  `${arP('quran', x.example.ar)}${ref(x.example.ref)}</li>`;

const lettersBlock = (b) => `<ul class="lsn-letters">${b.items.map(letterCard).join('')}</ul>`;

/* A notion: its title is a label, a single Arabic letter, or (when neither is given) the Arabic sample itself. */
const entry = (x, k) => {
  const title = x.label
    ? `<h3>${arText(x.label)}</h3>`
    : x.letter
      ? `<h3 class="entry-letter"><span class="glyph" lang="ar">${x.letter}</span></h3>`
      : '';
  const art = x.ar
    ? title
      ? `<p class="entry-ar" lang="ar" dir="rtl">${arPieces(x.ar)}</p>`
      : `<h3 class="entry-ar" lang="ar" dir="rtl">${arPieces(x.ar)}</h3>`
    : '';
  return `<li data-reveal style="--i:${k % 4}">${art}<div class="entry-text">${title}<p>${arText(x.text)}</p></div></li>`;
};

const entriesBlock = (b) => `<ul class="card entries">${b.items.map(entry).join('')}</ul>`;

const exampleCard = (x, k) =>
  `<li class="card" data-reveal style="--i:${k}"><figure class="ayah"><blockquote class="quran" lang="ar" dir="rtl">${x.ar}</blockquote>` +
  `<figcaption><p>${arText(x.note)}</p>${ref(x.ref)}</figcaption></figure></li>`;

const examplesBlock = (b) => `<ul class="grid ${cols(b.items.length)} examples">${b.items.map(exampleCard).join('')}</ul>`;

const quizOption = (o, k) => {
  const dot = `<span class="selfcheck-dot" aria-hidden="true">${icon('check', 'yes')}${icon('close', 'no')}</span>`;
  const text = isArabic(o) ? `<span lang="ar" dir="rtl">${o}</span>` : `<span>${arText(o)}</span>`;
  return `<button type="button" class="selfcheck-opt" data-opt="${k}" aria-pressed="false">${dot}${text}</button>`;
};

const questionBlock = (b, n) =>
  `<div class="card selfcheck" data-quiz="${n}" data-reveal><h3>${arText(b.prompt)}</h3>` +
  `<div class="selfcheck-opts">${b.options.map(quizOption).join('')}</div>` +
  '<p class="selfcheck-out" role="status" aria-live="polite" data-quiz-out></p></div>';

const widgetBlock = (b) => (b.name === 'makhrajViewer' ? makhrajViewerHtml(b.params) : '');

/* ───── Sections ───── */

/**
 * Groups the blocks into page sections: a caption opens a section and the visual blocks after it join it;
 * the summary, the letter map, the examples and the question each get their own section with a heading.
 */
const bodySections = (blocks) => {
  const L = labels();
  const out = [];
  let open = null;
  const own = (title, body, lead = '') => {
    out.push({ title, lead, body: [body] });
    open = null;
  };
  blocks.forEach((b, n) => {
    if (b.type === 'summary') return own('', summaryBlock(b));
    if (b.type === 'caption') {
      open = { title: b.text, body: [] };
      return out.push(open);
    }
    if (b.type === 'examples') return own(L.inQuran, examplesBlock(b));
    if (b.type === 'question') return own(L.selfCheck, questionBlock(b, n));
    if (b.type === 'widget' && b.name === 'nunLetterMap') {
      const m = nunLetterMap();
      return own(m.title, letterMapHtml(b.params), m.hint);
    }
    const html = { rules: rulesBlock, letters: lettersBlock, entries: entriesBlock, widget: widgetBlock }[b.type]?.(b) ?? '';
    if (!open) {
      open = { title: '', body: [] };
      out.push(open);
    }
    open.body.push(html);
  });
  return out;
};

const renderSections = (list) => {
  let turn = 0;
  return list
    .map((s, k) => {
      const first = k === 0;
      // The opening section continues the header on paper; the rest alternate so each part of the lesson reads as its own band.
      const tone = first ? 'paper' : turn++ % 2 ? 'paper' : 'haze';
      return section(`<div class="stack lsn-stack">${s.body.join('')}</div>`, {
        tone,
        cls: `lsn${first ? ' lsn-first' : ''}`,
        head: s.title ? { title: s.title, lead: s.lead } : null,
      });
    })
    .join('');
};

/* ───── Previous / next ───── */

const pager = (id) => {
  const all = lessons();
  const n = all.findIndex((x) => x.id === id);
  const prev = all[(n - 1 + all.length) % all.length];
  const next = all[(n + 1) % all.length];
  const nav = topicNav();
  const link = (x, label, dir) => {
    const tag = `<span class="pager-label">${dir < 0 ? icon('back') : ''}<span>${label}</span>${dir > 0 ? icon('arrow') : ''}</span>`;
    const art = `<span class="pager-ar" lang="ar" aria-hidden="true" data-ar="${esc(x.carousel.glyph)}"></span>`;
    return to(x.id, `${tag}<span class="pager-name">${x.name}</span>${art}`, { class: `card tap pager-link${dir > 0 ? ' next' : ''}` });
  };
  return `<div class="pager" data-reveal>${link(prev, nav.previous, -1)}${link(next, nav.next, 1)}</div>`;
};

/* ───── Behaviour ───── */

/** Self-check: a right answer shows the explanation, a wrong one asks to try again; the result is announced politely. */
const mountQuiz = (root, signal, blocks) => {
  $$('[data-quiz]', root).forEach((box) => {
    const b = blocks[Number(box.dataset.quiz)];
    const out = box.querySelector('[data-quiz-out]');
    box.addEventListener(
      'click',
      (e) => {
        const opt = e.target.closest('[data-opt]');
        if (!opt) return;
        const k = Number(opt.dataset.opt);
        const right = k === b.correct;
        $$('[data-opt]', box).forEach((x) => {
          const on = x === opt;
          x.setAttribute('aria-pressed', String(on));
          if (on) x.dataset.result = right ? 'right' : 'wrong';
          else if (right) delete x.dataset.result;
        });
        box.dataset.result = right ? 'right' : 'wrong';
        out.innerHTML = right ? arText(b.explanation) : labels().tryAgain;
      },
      { signal },
    );
  });
};

export default (id) => {
  const lesson = lessonById(id);
  const group = lessonGroups().find((g) => g.lessons.includes(id));
  const back = topicNav().all.replace(/^←\s*/, '');
  const head = pageHead({
    back: { to: 'topics', label: back },
    eyebrow: group ? group.title : '',
    title: lesson.name,
    lead: `${lesson.subtitle}.`,
    aside: headWord(lesson.carousel.glyph),
  });
  const html =
    head + renderSections(bodySections(lesson.blocks)) + section(`${pager(id)}<div class="mt">${testTeaser()}</div>`, { cls: 'lsn-end' });
  return {
    title: lesson.name.replace(/<[^>]+>/g, ''),
    description: `${lesson.subtitle}.`,
    html,
    mount(root, { signal }) {
      const blocks = lesson.blocks;
      const viewer = blocks.find((b) => b.type === 'widget' && b.name === 'makhrajViewer');
      if (viewer) mountMakhrajViewer(root, signal, viewer.params);
      if (blocks.some((b) => b.type === 'widget' && b.name === 'nunLetterMap')) mountLetterMap(root, signal);
      mountQuiz(root, signal, blocks);
    },
  };
};
