/* MyQamar app page: what the app does, screenshots, the mushaf reader and the store links. */
import { qamarPage } from '../content/app.js';
import { mushafHtml, mountMushaf } from '../features/mushaf.js';
import { closing } from '../parts.js';
import { btn, esc, list, pageHead, scroller, section } from '../ui.js';
import { backToHome } from '../features/head.js';

const img = (i, extra = '') =>
  `<img src="img/${i.img}.webp" width="${i.width}" height="${i.height}" alt="${esc(i.alt)}" loading="lazy"${extra}>`;

const storeButtons = (s, dark = false) =>
  btn({ href: s.appStore.href }, s.appStore.label, { kind: dark ? 'sun' : '' }) +
  btn({ href: s.googlePlay.href }, s.googlePlay.label, { kind: 'ghost' }) +
  btn({ href: s.web.href }, s.web.label, { kind: 'ghost', arrow: true });

const reading = (p) =>
  section(
    `<div class="split qm-split"><div class="stack" style="--gap:1.5rem" data-reveal><div class="qm-brand"><img class="app-logo" src="img/${p.logo.img}.webp" width="${p.logo.width}" height="${p.logo.height}" alt=""><span class="eyebrow">${esc(p.name)}</span></div><h2>${p.reading.title}</h2><p class="lead">${p.reading.lead}</p>${list(p.reading.features)}</div><div data-reveal style="--i:1">${mushafHtml()}</div></div>`,
  );

const learning = (p) =>
  section(
    `<div class="split qm-split flip"><div class="stack" style="--gap:1.5rem" data-reveal><h2>${p.learning.title}</h2><p class="lead">${p.learning.lead}</p>${list(p.learning.features)}</div><div class="qm-stage" data-reveal style="--i:1">${img(p.learning.image)}</div></div>`,
    { tone: 'haze' },
  );

const shots = (p) => {
  const s = p.screenshots;
  const items = s.items.map((i) => `<figure class="qm-shot">${img(i)}</figure>`).join('');
  return section(scroller(items, { label: s.title, col: 'min(17rem, 68%)' }), { tone: 'deep', head: { title: s.title } });
};

const worship = (p) => {
  const w = p.worship;
  const cards = w.features
    .map(
      (f, i) =>
        `<li class="card" data-reveal style="--i:${i % 3}"><span class="card-num">0${i + 1}</span><h3>${f.title}</h3><p>${f.text}</p></li>`,
    )
    .join('');
  return section(
    `<ul class="grid c3">${cards}</ul><div class="qm-end" data-reveal><p class="lead">${w.note}</p><div class="actions">${storeButtons(w.stores)}</div></div>`,
    {
      head: { title: w.title },
    },
  );
};

export default () => {
  const p = qamarPage();
  const head = pageHead({
    back: backToHome(),
    title: p.title,
    lead: p.lead,
    actions: storeButtons(p.worship.stores),
  });
  return {
    title: p.title,
    description: p.lead,
    html: head + reading(p) + learning(p) + shots(p) + worship(p) + closing(),
    mount: (root, { signal }) => mountMushaf(root, signal),
  };
};
