/* Home page. */
import { hadith, hero, route, sections, teachingCard } from '../content/home.js';
import { makhrajPoints, makhrajViewer } from '../content/makhraj.js';
import { flashcards, inside, know, wordDemo } from '../content/practice.js';
import { carousel, lessons, lessonsBlock } from '../content/lessons.js';
import { reviewsHome } from '../content/reviews.js';
import { a11y } from '../content/shell.js';
import { gift, prices } from '../content/pricing.js';
import { cabHome } from '../content/cabinet.js';
import { qamar } from '../content/app.js';
import { faqHome } from '../content/faq.js';
import { timeHome } from '../content/enroll.js';
import { closing, faqList, founderSplit, lessonCard, priceCards, programCards, resultSection, reviewsShort, testTeaser } from '../parts.js';
import { $, $$, btn, chips, esc, glyph, icon, list, scroller, scrollerNav, secHead, section, stats, textLink, to } from '../ui.js';

/* ───── Sections ───── */

const stage = () => {
  const v = makhrajViewer();
  const name = lessons()[0].name;
  return `<div class="stage" data-stage data-reveal style="--i:2" role="group" aria-label="${esc(name)}"><div class="stage-top"><span>${name}</span><span data-stage-count></span></div><div class="stage-letters" lang="ar" data-stage-letters></div><div><div class="stage-info"><h2 data-stage-name></h2><p data-stage-hint></p></div><div class="stage-foot">${to('makhraj', `<span>${carousel().open}</span>${icon('arrow')}`, { class: 'link' })}<button type="button" class="round-btn" data-stage-toggle></button><button type="button" class="round-btn" data-stage-go="-1" aria-label="${esc(v.prev)}">${icon('left')}</button><button type="button" class="round-btn" data-stage-go="1" aria-label="${esc(v.next)}">${icon('right')}</button></div><div class="stage-bar" style="margin-top:1.1rem"><i data-stage-bar></i></div></div></div>`;
};

const heroBlock = () => {
  const h = hero();
  return `<section class="hero"><div class="glow"></div><div class="wrap hero-in"><div class="hero-copy"><p class="eyebrow" data-reveal>${h.eyebrow}</p><h1 data-reveal>${h.title}</h1><div data-reveal style="--i:1">${chips(h.tags)}</div><div class="actions" data-reveal style="--i:1">${btn(h.primary.to, h.primary.label, { arrow: true })}${btn(h.secondary.to, h.secondary.label, { kind: 'ghost' })}</div><div data-reveal style="--i:2;width:100%">${stats(h.facts.map((f) => [f.value, f.label]))}</div></div>${stage()}</div></section>`;
};

const knowBlock = () => {
  const k = know();
  return section(
    `<ul class="know" aria-label="${esc(k.ariaLabel)}">${k.items
      .map(
        (x, i) =>
          `<li data-reveal style="--i:${i}"><span class="label">${x.label}</span><blockquote>${x.quote}</blockquote><p>${x.text}</p></li>`,
      )
      .join('')}</ul>`,
    { head: { title: k.title } },
  );
};

const routeBlock = () => {
  const r = route();
  const tones = ['', 'peach', 'sun', 'plum'];
  return section(
    `<ul class="route">${r.items
      .map(
        (x, i) =>
          `<li data-reveal style="--i:${i}">${to(
            x.to,
            `<div class="route-top">${glyph(x.ar || x.symbol, { tone: tones[i], plain: !x.ar })}<span class="corner">${icon('arrow')}</span></div><div><h3>${x.title}</h3><p class="small">${x.text}</p></div>`,
            { class: 'card tap' },
          )}</li>`,
      )
      .join('')}</ul>`,
    { head: { title: r.title } },
  );
};

const programsBlock = () => {
  const s = sections().programs;
  return section(programCards(), { tone: 'haze', head: { title: s.title, lead: s.lead, split: true } });
};

const insideBlock = () => {
  const x = inside();
  const w = wordDemo();
  const f = flashcards();
  const bars = [38, 70, 52, 92, 60, 80, 44, 96, 58, 74, 40, 86, 62, 48, 78, 56];
  const parts = {
    wordDemo: `<div class="card b7" data-words data-reveal><h3>${w.title}</h3><p class="small muted">${w.hint}</p><div class="words">${w.words
      .map((word, i) => `<button type="button" lang="ar" data-word="${i}" aria-pressed="${i === w.defaultIndex}">${word.ar}</button>`)
      .join('')}</div><p class="tip" data-tip aria-live="polite"></p></div>`,
    flashcards: `<div class="card plum b5" data-cards data-reveal style="--i:1"><h3>${f.title}</h3><p class="small">${f.hint}</p><button type="button" class="flash" data-flash></button><button type="button" class="link" data-next-card style="justify-self:start">${f.nextHint.replace(/\s*→\s*$/, '')}${icon('arrow')}</button></div>`,
    reading: `<div class="card b4" data-reveal><div class="wave" aria-hidden="true">${bars.map((h, i) => `<i style="--h:${h};--d:${(i * 0.11).toFixed(2)}"></i>`).join('')}</div><h3>${x.reading.title}</h3><p>${x.reading.text}</p></div>`,
    week: `<div class="card b8" data-reveal style="--i:1"><h3>${x.week.title}</h3><ol class="week">${x.week.steps.map((s) => `<li><b>${s.title}</b><span>${s.text}</span></li>`).join('')}</ol></div>`,
    assignment: `<div class="card" data-reveal><div class="split lean" style="align-items:center;gap:1.5rem 3rem"><div class="stack" style="--gap:.5rem"><h3>${x.assignment.title}</h3><p>${x.assignment.text}</p></div><ul class="marks">${x.assignment.tags
      .map((m) => `<li class="mark-${m.status === 'ok' ? 'ok' : 'repeat'}">${icon(m.status === 'ok' ? 'check' : 'replay')}${m.text}</li>`)
      .join('')}</ul></div></div>`,
  };
  const order = ['wordDemo', 'flashcards', 'reading', 'week', 'assignment'];
  return section(`<div class="bento">${order.map((k) => parts[k]).join('')}</div>`, {
    head: { title: x.title, lead: x.lead, split: true },
  });
};

const lessonsBlockHtml = () => {
  const c = carousel();
  return `<section class="sec tone-paper" data-scroll-box><div class="wrap"><div class="head-row">${secHead({ title: c.title, lead: c.lead })}${scrollerNav(c.prev, c.next)}</div>${scroller(
    lessons()
      .map((l, i) => lessonCard(l, i))
      .join(''),
    { label: c.ariaLabel, col: 'min(16.5rem, 78%)' },
  )}</div></section>`;
};

const onlineBlock = () => {
  const b = lessonsBlock();
  const c = teachingCard();
  return section(
    `<div class="split"><div class="stack" style="--gap:1.5rem" data-reveal><h2>${b.title}</h2><p class="lead">${b.lead}</p>${list(c.items)}<div class="row"><span class="small muted">${c.languagesLabel}</span>${chips(c.languages, 'solid')}</div>${textLink('method', c.title)}</div><ol class="steps" data-reveal style="--i:1">${b.steps
      .map((s) => `<li><h3>${s.title}</h3><p>${s.text}</p></li>`)
      .join('')}</ol></div>`,
    { tone: 'haze' },
  );
};

const pricesBlock = () => {
  const p = prices();
  const tm = timeHome();
  return section(`${priceCards()}<div class="end-row">${textLink('price', tm.title.replace(/<[^>]+>/g, ''))}</div>`, {
    tone: 'deep',
    head: { title: p.title, lead: p.lead, split: true },
  });
};

const reviewsBlock = () => {
  const r = reviewsHome();
  return section(
    `<div data-reveal>${reviewsShort()}</div><div class="end-row">${btn(r.cta.to, r.cta.label, { kind: 'ghost', arrow: true })}</div>`,
    {
      tone: 'haze',
      head: { title: r.title },
    },
  );
};

const hadithBlock = () => {
  const h = hadith();
  return section(
    `<figure class="hadith" data-reveal><blockquote class="quran" lang="ar" dir="rtl">${h.ar}</blockquote><figcaption class="stack center" style="--gap:.75rem"><p>${h.lead}</p><p class="saying">${h.text}</p><p class="small">${h.source}</p></figcaption></figure>`,
    { tone: 'night', narrow: true },
  );
};

const extrasBlock = () => {
  const c = cabHome();
  const q = qamar();
  const g = gift();
  return section(
    `<div class="grid c3"><div class="card" data-reveal>${glyph(icon('lock'), { plain: true })}<h3>${c.title}</h3><p>${c.lead}</p>${list(c.items)}${to(c.cta.to, `${c.cta.label}${icon('arrow')}`, { class: 'go' })}</div><div class="card lilac" data-reveal style="--i:1"><img class="app-logo" src="img/${q.logo.img}.webp" width="${q.logo.width}" height="${q.logo.height}" alt="" loading="lazy"><h3>${q.title}</h3><p>${q.lead}</p>${to(q.cta.to, `${q.cta.label}${icon('arrow')}`, { class: 'go' })}</div><div class="card peach" data-reveal style="--i:2">${glyph(icon('gift'), { plain: true, tone: 'sun' })}<h3>${g.title}</h3><p>${g.lead}</p><a class="go" href="${esc(g.cta.href)}" target="_blank" rel="noopener">${g.cta.label}${icon('out')}</a></div></div>`,
  );
};

const faqBlock = () => {
  const f = faqHome();
  return section(
    `<div class="split lean"><div class="stack" style="--gap:1.5rem" data-reveal><h2>${f.title}</h2>${textLink(f.cta.to, f.cta.label)}</div><div data-reveal style="--i:1">${faqList(f.count)}</div></div>`,
  );
};

/* ───── Behaviour ───── */

/* What the visitor left the home widgets on: kept while the tab lives, so a language switch does not reset them. */
const seen = { point: 4, paused: false, word: null, card: null, cardBack: false };

/** Letter stage in the hero: steps through the articulation points, by itself and with the arrows. */
const mountStage = (root, signal) => {
  const box = $('[data-stage]', root);
  if (!box) return;
  const points = makhrajPoints();
  const counter = makhrajViewer().counter;
  const el = {
    letters: $('[data-stage-letters]', box),
    name: $('[data-stage-name]', box),
    hint: $('[data-stage-hint]', box),
    count: $('[data-stage-count]', box),
    bar: $('[data-stage-bar]', box),
    toggle: $('[data-stage-toggle]', box),
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let i = seen.point;
  let timer = 0;
  let swapTimer = 0;

  const paint = () => {
    const p = points[i];
    el.letters.textContent = p.letters;
    el.letters.dataset.n = String(p.letters.split(' ').length);
    el.name.textContent = p.name;
    el.hint.textContent = p.hint;
    el.count.textContent = counter.replace('{n}', String(i + 1));
    el.bar.style.width = `${((i + 1) / points.length) * 100}%`;
  };
  const go = (step) => {
    i = (i + step + points.length) % points.length;
    seen.point = i;
    box.classList.add('swap');
    clearTimeout(swapTimer);
    swapTimer = setTimeout(() => {
      paint();
      box.classList.remove('swap');
    }, 240);
  };
  const stop = () => clearInterval(timer);
  /* Runs only until the visitor pauses it or takes over with the arrows; never under reduced motion. */
  const play = () => {
    stop();
    if (still || seen.paused) return;
    timer = setInterval(() => !document.hidden && go(1), 4200);
  };
  const paintToggle = () => {
    el.toggle.hidden = still;
    el.toggle.innerHTML = icon(seen.paused ? 'play' : 'pause');
    el.toggle.setAttribute('aria-label', seen.paused ? a11y().playStage : a11y().pauseStage);
  };
  const pause = (on) => {
    seen.paused = on;
    paintToggle();
    play();
  };

  paint();
  paintToggle();
  play();
  box.addEventListener(
    'click',
    (e) => {
      if (e.target.closest('[data-stage-toggle]')) return pause(!seen.paused);
      const b = e.target.closest('[data-stage-go]');
      if (!b) return;
      pause(true);
      go(Number(b.dataset.stageGo));
    },
    { signal },
  );
  /* Hovering or tabbing into the card holds it still for as long as the visitor is there */
  box.addEventListener('pointerenter', stop, { signal });
  box.addEventListener('pointerleave', play, { signal });
  box.addEventListener('focusin', stop, { signal });
  box.addEventListener('focusout', (e) => !box.contains(e.relatedTarget) && play(), { signal });
  signal.addEventListener('abort', () => {
    stop();
    clearTimeout(swapTimer);
  });
};

/** Tap a word of the ayah to read the teacher's remark about it. */
const mountWords = (root, signal) => {
  const box = $('[data-words]', root);
  if (!box) return;
  const w = wordDemo();
  const tip = $('[data-tip]', box);
  const pick = (i) => {
    seen.word = i;
    $$('[data-word]', box).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.word) === i)));
    tip.innerHTML = `<b>${w.tipLabel}</b>${w.words[i].tip}`;
  };
  pick(seen.word ?? w.defaultIndex);
  box.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest('[data-word]');
      if (b) pick(Number(b.dataset.word));
    },
    { signal },
  );
};

/** Letter flashcards: front is the letter, back is where the sound is born. */
const mountCards = (root, signal) => {
  const box = $('[data-cards]', root);
  if (!box) return;
  const f = flashcards();
  const card = $('[data-flash]', box);
  let i = seen.card ?? f.defaultIndex;
  let back = seen.cardBack;
  let turning = 0;
  const paint = () => {
    seen.card = i;
    seen.cardBack = back;
    const c = f.cards[i];
    card.innerHTML = back
      ? `<span class="name">${c.name}</span><span>${c.text}</span>`
      : `<span class="big" lang="ar">${c.ar}</span><span class="small">${f.flipHint}</span>`;
    card.setAttribute('aria-pressed', String(back));
  };
  const turn = () => {
    card.classList.remove('turn');
    void card.offsetWidth;
    card.classList.add('turn');
    clearTimeout(turning);
    turning = setTimeout(paint, 200);
  };
  signal.addEventListener('abort', () => clearTimeout(turning));
  paint();
  card.addEventListener(
    'click',
    () => {
      back = !back;
      turn();
    },
    { signal },
  );
  $('[data-next-card]', box).addEventListener(
    'click',
    () => {
      i = (i + 1) % f.cards.length;
      back = false;
      turn();
    },
    { signal },
  );
};

export default () => ({
  title: '',
  html:
    heroBlock() +
    knowBlock() +
    routeBlock() +
    programsBlock() +
    insideBlock() +
    lessonsBlockHtml() +
    section(testTeaser()) +
    onlineBlock() +
    resultSection() +
    pricesBlock() +
    section(founderSplit()) +
    reviewsBlock() +
    hadithBlock() +
    extrasBlock() +
    faqBlock() +
    closing(),
  mount(root, { signal }) {
    mountStage(root, signal);
    mountWords(root, signal);
    mountCards(root, signal);
  },
});
