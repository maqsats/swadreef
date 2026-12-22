/* Lesson examples index: the ten topics in their two groups, then pictures of real lesson pages and books. */
import { lessonGroups, lessonsBlock } from '../content/lessons.js';
import { topicsPage } from '../content/shell.js';
import { lessonById, lessonCard, testTeaser } from '../parts.js';
import { section } from '../ui.js';
import { innerHead } from '../features/head.js';
import { booksSection, mountGallery, pagesRollSection } from '../features/gallery.js';

const group = (g, tone) =>
  section(
    `<ul class="lesson-grid" style="--cols:${g.lessons.length % 3 === 0 ? 3 : 4}">${g.lessons
      .map((id, k) => `<li data-reveal style="--i:${k % 4}">${lessonCard(lessonById(id), k)}</li>`)
      .join('')}</ul>`,
    { tone, cls: tone === 'paper' ? 'lsn-first' : '', head: { title: g.title } },
  );

export default () => {
  const p = topicsPage();
  const [letters, rules] = lessonGroups();
  return {
    title: p.title,
    description: p.lead,
    html:
      innerHead({ title: p.title, lead: p.lead, word: lessonsBlock().indexCard.ar }) +
      group(letters, 'paper') +
      group(rules, 'deep') +
      pagesRollSection('haze') +
      booksSection() +
      section(testTeaser(), { tone: 'haze' }),
    mount(root, { signal }) {
      mountGallery(root, signal);
    },
  };
};
