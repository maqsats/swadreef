/* Privacy policy page. */
import { privacyPage } from '../content/shell.js';
import { innerHead } from '../features/head.js';
import { section } from '../ui.js';

export default () => {
  const p = privacyPage();
  const items = p.items.map((x) => `<li><p>${x}</p></li>`).join('');
  return {
    title: p.title,
    description: p.lead,
    html: innerHead(p) + section(`<ol class="steps policy" data-reveal>${items}</ol>`, { narrow: true }),
  };
};
