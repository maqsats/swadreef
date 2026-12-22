/* Level tests page. */
import { testPage } from '../content/shell.js';
import { mountQuiz, quizHtml } from '../features/quiz.js';
import { closing } from '../parts.js';
import { pageHead, section } from '../ui.js';
import { backToHome } from '../features/head.js';

export default () => {
  const p = testPage();
  return {
    title: p.title,
    description: p.lead,
    html: pageHead({ back: backToHome(), title: p.title, lead: p.lead }) + section(quizHtml()) + closing(),
    mount: (root, { signal }) => mountQuiz(root, signal),
  };
};
