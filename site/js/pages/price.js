/* Price page: price cards, time picker, payment rules, gift certificate. */
import { timeHome } from '../content/enroll.js';
import { gift, paymentRules, pricePage, prices } from '../content/pricing.js';
import { mountSlotPicker, slotPickerHtml } from '../features/slots.js';
import { closing, priceCards } from '../parts.js';
import { btn, esc, list, pageHead, section } from '../ui.js';
import { backToHome } from '../features/head.js';

// Keep the programme the visitor already chose, but make the format individual: slots are for individual lessons.
const CONTINUE = JSON.stringify({ program: -1, format: 0 });

const timeBlock = () => {
  const tm = timeHome();
  return section(
    `<div class="card time-card" data-reveal>${slotPickerHtml({ byFormat: false })}<div class="time-next">${btn(tm.next.to, tm.next.label, { arrow: true, 'data-prefill': CONTINUE })}</div></div>`,
    { tone: 'haze', head: { title: tm.title, lead: tm.lead, split: true } },
  );
};

const rulesBlock = () => {
  const r = paymentRules();
  return section(`<div class="split lean"><h2 data-reveal>${r.title}</h2><div data-reveal style="--i:1">${list(r.items)}</div></div>`);
};

const giftBlock = () => {
  const g = gift();
  const pics = g.images
    .map(
      (x, i) =>
        `<figure class="gift-pic" data-reveal style="--i:${i}"><img src="img/${x.img}.webp" width="${x.width}" height="${x.height}" alt="${esc(x.alt)}" loading="lazy"></figure>`,
    )
    .join('');
  return section(
    `<div class="split"><div class="stack" style="--gap:1.4rem" data-reveal><h2>${g.title}</h2><p class="lead">${g.lead}</p><div class="actions">${btn({ href: g.cta.href }, g.cta.label, { lead: 'whatsapp' })}</div></div><div class="gift-pics">${pics}</div></div>`,
    { tone: 'deep' },
  );
};

export default () => {
  const p = pricePage();
  return {
    title: p.title,
    description: p.lead,
    html:
      pageHead({ back: backToHome(), title: p.title, lead: p.lead }) +
      section(`<h2 class="sr">${prices().title}</h2>${priceCards()}`) +
      timeBlock() +
      rulesBlock() +
      giftBlock() +
      closing(),
    mount: (root, { signal }) => mountSlotPicker(root, signal),
  };
};
