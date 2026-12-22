/* The seven-step learning path, shared by the Programs and Method pages. */
import { path } from '../content/method.js';
import { glyph, section } from '../ui.js';

/* One step: Arabic-Indic numeral tile, title, one line. */
const step = (s, i) =>
  `<li data-reveal style="--i:${i % 3}">${glyph(s.ar, { size: '3.25rem' })}<div><h3>${s.title}</h3><p>${s.text}</p></div></li>`;

/* Heading on the left, the steps joined by a dotted line on the right. */
export const pathSection = (tone = 'paper') => {
  const p = path();
  return section(
    `<div class="split lean"><div class="stack sticky-col" style="--gap:1.25rem" data-reveal><h2>${p.title}</h2><p class="lead">${p.lead}</p></div><ol class="trail">${p.steps.map(step).join('')}</ol></div>`,
    { tone },
  );
};
