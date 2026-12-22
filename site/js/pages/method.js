/* Method page. */
import { method, methodPage, pass } from '../content/method.js';
import { booksSection, mountGallery } from '../features/gallery.js';
import { innerHead } from '../features/head.js';
import { pathSection } from '../features/path.js';
import { closing } from '../parts.js';
import { icon, section } from '../ui.js';

/* The academy method: heading on the left, the seven principles as a numbered list. */
const methodBlock = () => {
  const m = method();
  return section(
    `<div class="split lean"><div class="stack sticky-col" style="--gap:1.25rem" data-reveal><h2>${m.title}</h2><p class="lead">${m.lead}</p></div><ol class="steps" data-reveal style="--i:1">${m.items.map((x) => `<li><h3>${x}</h3></li>`).join('')}</ol></div>`,
  );
};

const PASS_ICON = { done: 'check', current: 'clock', next: 'arrow' };

/* The reading passport as a sample card: done, current and next rows. */
const passportCard = (card) =>
  `<div class="passport" data-reveal style="--i:1"><div class="passport-top"><h3>${card.title}</h3><span class="tag">${card.note}</span></div><ul class="passport-rows">${card.rows
    .map(
      (r) =>
        `<li class="pass-row ${r.status}"><span class="dot" aria-hidden="true">${icon(PASS_ICON[r.status])}</span><div><p class="label">${r.label}</p><p class="what">${r.text}</p></div></li>`,
    )
    .join('')}</ul></div>`;

/* Reading passport: the idea in words beside the sample. */
const passBlock = () => {
  const p = pass();
  return section(
    `<div class="split"><div class="stack" style="--gap:1.25rem" data-reveal><h2>${p.title}</h2><p class="lead">${p.lead}</p><p>${p.text}</p></div>${passportCard(p.card)}</div>`,
    { tone: 'deep' },
  );
};

export default () => {
  const p = methodPage();
  return {
    title: p.title,
    description: p.lead,
    html: innerHead(p) + methodBlock() + pathSection('haze') + passBlock() + booksSection('paper') + closing(),
    mount: (root, { signal }) => mountGallery(root, signal),
  };
};
