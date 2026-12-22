/* The "letter after nun" map: tap one of the 28 letters and see the rule, its colour and a Quranic word. */
import { nunLetterMap, refLabel } from '../content/rules.js';
import { $, $$, esc } from '../ui.js';
import { hue } from './tones.js';

const ruleOf = (m, letter) => m.rules.find((r) => r.id === letter.rule);

/* The answer: rule name, the sentence about the letter, and the word from the Quran. */
const answer = (m, letter) => {
  const r = ruleOf(m, letter);
  const s = m.sentence;
  const say = `<p>${s.before} <span lang="ar" dir="rtl">${letter.ar}</span>${s.after}${r.text}${s.end}</p>`;
  const cite = `<figcaption><cite>${refLabel()}, ${letter.example.ref}</cite></figcaption>`;
  return `<div class="lmap-say"><h3>${r.name}</h3>${say}</div><figure class="lmap-word"><p class="quran" lang="ar" dir="rtl">${letter.example.ar}</p>${cite}</figure>`;
};

const key = (m, l, k, i) =>
  `<button type="button" class="lmap-key ${hue(ruleOf(m, l).tone)}" data-letter="${k}" aria-pressed="${k === i}" lang="ar">${esc(l.ar)}</button>`;

const pickIndex = (m, ar) =>
  Math.max(
    0,
    m.letters.findIndex((l) => l.ar === ar),
  );

let keptLetter = null; // the letter the visitor tapped last: survives a language switch

/** params { initialLetter }: Arabic letter selected on load (the content default when missing). */
export const letterMapHtml = (params = {}) => {
  const m = nunLetterMap();
  const i = pickIndex(m, keptLetter || params.initialLetter || m.defaultLetter);
  const legend = m.rules.map((r) => `<li class="${hue(r.tone)}"><i aria-hidden="true"></i>${r.name}</li>`).join('');
  const keys = m.letters.map((l, k) => key(m, l, k, i)).join('');
  const r = ruleOf(m, m.letters[i]);
  const out = `<div class="lmap-out ${hue(r.tone)}" data-lmap-out aria-live="polite">${answer(m, m.letters[i])}</div>`;
  return `<div class="lmap" data-lmap><div class="lmap-keys" dir="rtl">${keys}</div><div class="lmap-side">${out}<ul class="lmap-legend">${legend}</ul></div></div>`;
};

export const mountLetterMap = (root, signal) => {
  const box = $('[data-lmap]', root);
  if (!box) return;
  const m = nunLetterMap();
  const out = $('[data-lmap-out]', box);
  box.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest('[data-letter]');
      if (!b) return;
      const letter = m.letters[Number(b.dataset.letter)];
      keptLetter = letter.ar;
      $$('[data-letter]', box).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      out.className = `lmap-out ${hue(ruleOf(m, letter).tone)}`;
      out.innerHTML = answer(m, letter);
    },
    { signal },
  );
};
