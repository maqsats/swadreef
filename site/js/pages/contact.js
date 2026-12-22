/* Enrolment page. */
import { contactPage } from '../content/shell.js';
import { enrollExtrasHtml, enrollHtml, mountEnroll } from '../features/enroll.js';
import { pageHead, section } from '../ui.js';
import { backToHome } from '../features/head.js';

export default () => {
  const p = contactPage();
  return {
    title: p.title,
    description: p.lead,
    html:
      pageHead({ back: backToHome(), title: p.title, lead: p.lead }) +
      section(enrollHtml()) +
      section(enrollExtrasHtml(), { tone: 'haze' }),
    mount: (root, { signal }) => mountEnroll(root, signal),
  };
};
