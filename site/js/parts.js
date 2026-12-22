/* Blocks that appear on more than one page, built from the content files. */
import { getLang, t } from './i18n.js';
import { DATA } from './content/site.js';
import { end, instagram } from './content/shell.js';
import { programLabels, programs } from './content/programs.js';
import { prices } from './content/pricing.js';
import { carousel, labels as lessonLabels, lessons } from './content/lessons.js';
import { testCard } from './content/quiz.js';
import { faq } from './content/faq.js';
import { face, founderBlock } from './content/founder.js';
import { res8 } from './content/reviews.js';
import { get } from './store.js';
import { accordion, btn, esc, glyph, icon, invite, list, section, to } from './ui.js';
import { prefillAttr } from './features/head.js';

/** Closing invitation of a page. */
export const closing = () => {
  const e = end();
  const ig = instagram();
  return invite({
    title: e.title,
    lead: e.lead,
    actions: btn(e.cta.to, e.cta.label, { arrow: true }) + btn({ href: ig.href }, ig.label, { kind: 'ghost', lead: 'instagram' }),
  });
};

/** The four programme cards. */
export const programCards = () => {
  const l = programLabels();
  return `<ul class="progs" aria-label="${esc(l.list)}">${programs()
    .map(
      (p, i) =>
        `<li class="card prog" data-reveal style="--i:${i % 2}"><div class="prog-top"><span class="card-num">0${i + 1}</span><span class="prog-ar" lang="ar" aria-hidden="true">${p.ar}</span></div><h3>${to(p.id, p.name)}</h3><p>${p.who}</p>${list(p.get.slice(0, 3))}<div class="prog-foot"><p class="prog-cost">${p.cost.map((c) => `<span><b>${c.amount}</b> ${c.label}</span>`).join('')}</p>${btn('contact', l.signup, { small: true, kind: 'ghost', arrow: true, ...prefillAttr(p.prefill) })}</div></li>`,
    )
    .join('')}</ul>`;
};

/** Three price cards; the monthly package is the highlighted one. */
export const priceCards = () =>
  `<ul class="prices">${prices()
    .cards.map((c, i) => {
      const main = i === 1;
      return `<li class="card price${main ? ' plum' : ''}" data-reveal style="--i:${i}"><h3>${c.title}</h3><p class="amount"><b>${c.amount}</b>${c.per}</p>${list(c.items)}${btn(c.cta.to, c.cta.label, { kind: main ? 'sun' : 'ghost', ...prefillAttr(c.cta.prefill) })}</li>`;
    })
    .join('')}</ul>`;

/** Card of one lesson example. `n` only varies the colour of the artwork. */
export const lessonCard = (lesson, n = 0) => {
  const L = lessonLabels();
  const q = lesson.carousel.quote;
  return to(
    lesson.id,
    `<span class="lesson-art"><span class="big" lang="ar">${lesson.carousel.glyph}</span><span class="q" lang="ar">${q.ar}</span><span class="small">${L.quran}, ${q.ref}</span></span><h3>${lesson.name}</h3><p class="small">${lesson.subtitle}</p><span class="go">${carousel().open}${icon('arrow')}</span>`,
    { class: `card lesson-card t${n % 4}` },
  );
};

export const lessonById = (id) => lessons().find((x) => x.id === id);

/** Dark invitation to the level test, with a sample question. */
export const testTeaser = () => {
  const c = testCard();
  const done = get('quiz', {}).done;
  return `<div class="teaser night" data-reveal><div class="teaser-copy"><h2>${c.title}</h2><p class="lead">${c.lead}</p>${btn(c.to, done ? c.seeResult : c.start, { kind: 'sun', arrow: true })}</div><div class="sample" aria-hidden="true"><span class="eyebrow">${c.sample.label}</span>${glyph(c.sample.ar, { tone: 'sun' })}<p>${c.sample.question}</p></div></div>`;
};

/** Founder with portrait (or the academy sign while there is no photo). */
export const founderSplit = () => {
  const f = founderBlock();
  const p = face();
  const ig = instagram();
  const picture = p.photo
    ? `<img class="photo" src="${esc(p.photo)}" alt="${esc(p.alt)}" loading="lazy">`
    : `<span class="sign" aria-hidden="true"></span>`;
  return `<div class="split lean" style="align-items:center"><div class="portrait" data-reveal>${picture}</div><div class="stack" style="--gap:1.4rem" data-reveal><p class="eyebrow">${f.title}</p><h2>${f.name}</h2><p class="lead">${f.lead}</p><blockquote class="pull">${f.quote}</blockquote><div class="actions">${btn(f.cta.to, f.cta.label, { arrow: true })}${btn({ href: ig.href }, ig.label, { kind: 'ghost', lead: 'instagram' })}</div></div></div>`;
};

/** One review. short: the brief version used on the home page. */
export const reviewCard = (r, short = false) => {
  const kk = getLang() === 'kk';
  const original = r.l === 'kk'; // written in Kazakh by the student
  const paragraphs = short ? (kk ? r.hk || r.h : r.h) : kk ? r.xk || r.x : r.x;
  const name = kk && r.nk ? r.nk : r.n;
  return `<figure class="quote"><blockquote${original && !kk ? ' lang="kk"' : ''}>${paragraphs.map((x) => `<p>${x}</p>`).join('')}</blockquote><figcaption><span class="avatar" aria-hidden="true">${esc(name[0])}</span><span><b>${esc(name)}</b>${esc(t(r.ru, r.kk))}</span></figcaption></figure>`;
};

export const reviewsShort = () =>
  `<div class="reviews">${DATA.reviews
    .filter((r) => r.h && (getLang() === 'kk' || r.l !== 'kk')) // a review written in Kazakh has no Russian version
    .map((r) => reviewCard(r, true))
    .join('')}</div>`;

/** The first `count` questions (all when omitted). */
export const faqList = (count) =>
  accordion(
    faq()
      .slice(0, count)
      .map((x) => [x.q, `<p>${x.a}</p>`]),
    'faq',
  );

/** "What you get in 8 lessons": from point A to point B. */
export const resultSection = (tone = 'paper') => {
  const r = res8();
  const [a, b] = r.steps;
  const point = (s, cls) => `<div class="card ${cls}"><span class="card-num">${s.title}</span><h3>${s.text}</h3></div>`;
  return section(
    `<div class="stack" style="--gap:1.5rem" data-reveal><div class="ab">${point(a, 'deep')}<span class="arrow-line" aria-hidden="true"></span>${point(b, 'plum')}</div><ul class="ar-chips">${r.chips
      .map((c) => `<li>${glyph(c.ar)}${c.text}</li>`)
      .join('')}</ul><p class="small muted">${r.note}</p></div>`,
    { tone, head: { title: r.title, lead: r.lead } },
  );
};
