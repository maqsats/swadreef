/* About page. */
import { aboutPage, ayah as ayahText, facts, mission, sign, trust, why } from '../content/about.js';
import { innerHead } from '../features/head.js';
import { closing, founderSplit } from '../parts.js';
import { ayah, list, section, stats } from '../ui.js';

/* The verse in the shape the ayah component takes. */
const verse = () => {
  const a = ayahText();
  return { ar: a.ar, translation: a.text, source: a.source };
};

/* Mission: the six aims on the left, the verse and the closing note on the right. */
const missionBlock = () => {
  const m = mission();
  return section(
    `<div class="split"><div class="stack" style="--gap:1.5rem" data-reveal><h2>${m.title}</h2><p class="lead">${m.lead}</p>${list(m.items)}</div><div class="stack" style="--gap:1.25rem;--i:1" data-reveal><div class="card lilac verse">${ayah(verse())}</div><p class="note-box">${m.note}</p></div></div>`,
  );
};

/* Why this academy: the question, the answer as a heading, three cards and the motto. */
const whyBlock = () => {
  const w = why();
  const cards = w.items
    .map(
      (x, i) =>
        `<li class="card" data-reveal style="--i:${i}"><span class="card-num">0${i + 1}</span><h3>${x.title}</h3><p>${x.text}</p></li>`,
    )
    .join('');
  return section(`<ul class="grid c3">${cards}</ul><blockquote class="pull mt" data-reveal>${w.motto}</blockquote>`, {
    tone: 'haze',
    head: { eyebrow: w.question, title: w.title },
  });
};

/* Trust: the four facts and the five reasons side by side. */
const trustBlock = () => {
  const tr = trust();
  const steps = tr.items.map((x) => `<li><h3>${x.title}</h3><p>${x.text}</p></li>`).join('');
  return section(
    `<div class="split"><div class="stack sticky-col" style="--gap:2rem" data-reveal><h2>${tr.title}</h2><div class="facts">${stats(facts().map((f) => [f.value, f.label]))}</div></div><ol class="steps" data-reveal style="--i:1">${steps}</ol></div>`,
  );
};

/* The academy sign and what it stands for. */
const signBlock = () => {
  const s = sign();
  return section(
    `<div class="sign-block" data-reveal><span class="sign-mark" aria-hidden="true"></span><h2>${s.title}</h2><p class="lead">${s.text}</p></div>`,
    { tone: 'night', narrow: true },
  );
};

export default () => {
  const p = aboutPage();
  return {
    title: p.title,
    description: p.lead,
    html: innerHead(p) + missionBlock() + whyBlock() + trustBlock() + signBlock() + section(founderSplit(), { tone: 'haze' }) + closing(),
  };
};
