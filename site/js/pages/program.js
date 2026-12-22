/* One programme page: Tajweed from scratch, Tasheeh, individual or group learning. */
import { programPage, programs } from '../content/programs.js';
import { prices } from '../content/pricing.js';
import { mods } from '../content/makhraj.js';
import { innerHead, prefillAttr } from '../features/head.js';
import { mountGallery, pagesRollSection } from '../features/gallery.js';
import { closing, founderSplit, priceCards, resultSection } from '../parts.js';
import { btn, list, section } from '../ui.js';

/* "Course modules" use the old "program,format" pair; the sign-up link wants { program, format }. */
const prefillOf = (pair) => {
  if (!pair) return null;
  const [program, format] = pair.split(',').map(Number);
  return { program, format };
};

/* What you will learn: all four points as cards. */
const learnBlock = (p, pp) =>
  section(
    `<ul class="grid c4">${p.get.map((x, i) => `<li class="card" data-reveal style="--i:${i}"><span class="card-num">0${i + 1}</span><h3>${x}</h3></li>`).join('')}</ul>`,
    { head: { title: pp.learnTitle } },
  );

/* How the lessons go: the method sentence beside the format and the details. */
const howBlock = (p, pp) =>
  section(
    `<div class="split lean"><div class="stack" style="--gap:1.25rem" data-reveal><h2>${pp.howTitle}</h2><p class="lead">${p.how}</p></div><div class="card" data-reveal style="--i:1">${list([p.format, ...pp.details])}</div></div>`,
    { tone: 'haze' },
  );

/* The six modules of the Tajweed course with the two buttons below them. */
const modsBlock = () => {
  const m = mods();
  const cards = m.items
    .map(
      (x, i) =>
        `<li class="card" data-reveal style="--i:${i % 3}"><span class="card-num">0${i + 1}</span><h3>${x.title}</h3><p>${x.text}</p></li>`,
    )
    .join('');
  const actions = m.actions
    .map((a, i) => btn(a.to, a.label, { kind: i ? '' : 'ghost', arrow: Boolean(i), ...prefillAttr(prefillOf(a.prefill)) }))
    .join('');
  return section(`<ul class="grid c3">${cards}</ul><div class="actions end-row">${actions}</div>`, {
    tone: 'haze',
    head: { title: m.title, lead: m.lead, split: true },
  });
};

/* Prices with the programme-neutral heading of the home page. */
const pricesBlock = () => {
  const c = prices();
  return section(priceCards(), { tone: 'deep', head: { title: c.title, lead: c.lead, split: true } });
};

export default (id) => {
  const p = programs().find((x) => x.id === id) || programs()[0];
  const pp = programPage();
  const signup = btn('contact', pp.signup, { arrow: true, ...prefillAttr(p.prefill) });
  const tajweed = p.id === 'tajweed';
  return {
    title: p.name,
    description: p.who,
    html:
      innerHead({ title: p.name, lead: p.who, actions: signup, word: p.ar }) +
      learnBlock(p, pp) +
      howBlock(p, pp) +
      (tajweed ? resultSection('paper') + modsBlock() : '') +
      pricesBlock() +
      pagesRollSection('paper') +
      section(founderSplit(), { tone: 'haze' }) +
      closing(),
    mount: (root, { signal }) => mountGallery(root, signal),
  };
};
