/* Frequently asked questions page. */
import { faqPage } from '../content/faq.js';
import { innerHead } from '../features/head.js';
import { faqList } from '../parts.js';
import { btn, section } from '../ui.js';

export default () => {
  const p = faqPage();
  const ask = btn({ href: p.cta.href }, p.cta.label, { lead: 'whatsapp' });
  return {
    title: p.title,
    description: p.lead,
    html: innerHead({ ...p, actions: ask }) + section(`<div data-reveal>${faqList()}</div>`, { narrow: true }),
  };
};
