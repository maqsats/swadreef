/* Reviews page. */
import { invite, reviewsPage } from '../content/reviews.js';
import { DATA } from '../content/site.js';
import { innerHead } from '../features/head.js';
import { closing, reviewCard } from '../parts.js';
import { btn, secHead, section } from '../ui.js';

/* Every review in full, in columns. */
const allReviews = () => section(`<div class="reviews" data-reveal>${DATA.reviews.map((r) => reviewCard(r)).join('')}</div>`);

/* "Did you study with us?" with a WhatsApp button. */
const inviteBlock = () => {
  const i = invite();
  const button = `<div class="actions">${btn({ href: i.cta.href }, i.cta.label, { lead: 'whatsapp' })}</div>`;
  return section(secHead({ title: i.title, lead: i.lead, center: true, extra: button }), { tone: 'haze' });
};

export default () => {
  const p = reviewsPage();
  return {
    title: p.title,
    description: p.lead,
    html: innerHead(p) + allReviews() + inviteBlock() + closing(),
  };
};
