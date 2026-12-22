/* Programmes page. */
import { programsPage } from '../content/programs.js';
import { prices } from '../content/pricing.js';
import { innerHead } from '../features/head.js';
import { pathSection } from '../features/path.js';
import { closing, priceCards, programCards } from '../parts.js';
import { section } from '../ui.js';

/* The four programme cards under a heading that only screen readers see. */
const listBlock = (p) => section(`<h2 class="sr">${p.listTitle}</h2>${programCards()}`);

/* Prices under the same heading style the home page uses. */
const pricesBlock = () => {
  const p = prices();
  return section(priceCards(), { tone: 'deep', head: { title: p.title, lead: p.lead, split: true } });
};

export default () => {
  const p = programsPage();
  return {
    title: p.title,
    description: p.lead,
    html: innerHead(p) + listBlock(p) + pathSection('haze') + pricesBlock() + closing(),
  };
};
