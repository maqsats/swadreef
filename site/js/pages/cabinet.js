/* Personal cabinet: the gate and, once a code is accepted (or the demo is chosen), the student's dashboard. */
import { cabinetPage } from '../content/shell.js';
import { cabinetHtml, mountCabinet } from '../features/cabinet.js';
import { pageHead } from '../ui.js';
import { backToHome } from '../features/head.js';

export default () => {
  const p = cabinetPage();
  return {
    title: p.title,
    description: p.lead,
    html: `${pageHead({ back: backToHome(), title: p.title, lead: p.lead })}<div data-cab-root>${cabinetHtml()}</div>`,
    mount: (root, { signal }) => mountCabinet(root, signal),
  };
};
