/* Founder page. */
import { qamar } from '../content/app.js';
import { DATA } from '../content/site.js';
import { education, experience, founderPage, nameMeaning, story, teachers } from '../content/founder.js';
import { t } from '../i18n.js';
import { booksSection, mountGallery } from '../features/gallery.js';
import { innerHead } from '../features/head.js';
import { closing } from '../parts.js';
import { ayah, btn, esc, list, section } from '../ui.js';

/* The name in Arabic on a soft card, with the introduction beside it. */
const nameBlock = (n) =>
  section(
    `<div class="split lean center-y"><div class="name-card" data-reveal><span class="ar-big" lang="ar" dir="rtl">${n.ar}</span><p>${n.gloss}</p></div><p class="lead" data-reveal style="--i:1">${n.intro}</p></div>`,
  );

/* The two verses about "bayan", then the two paragraphs on what it means for the teacher. */
const versesBlock = (n) =>
  section(
    `<div class="ayahs">${n.ayahs.map((a, i) => `<div data-reveal style="--i:${i}">${ayah({ ...a, translation: a.text })}</div>`).join('')}</div><div class="paras">${n.paragraphs
      .map((x, i) => `<p data-reveal style="--i:${i}">${x}</p>`)
      .join('')}</div>`,
    { tone: 'night' },
  );

/* "My path": the story and the signature. */
const storyBlock = () => {
  const s = story();
  return section(
    `<div class="split lean"><h2 class="sticky-col" data-reveal>${s.title}</h2><div class="prose story" data-reveal style="--i:1">${s.paragraphs
      .map((x) => `<p>${x}</p>`)
      .join('')}<p class="signature">${s.signature}</p></div></div>`,
  );
};

/* Education beside experience. */
const careerBlock = () => {
  const e = education();
  const x = experience();
  return section(
    `<div class="split lean"><div class="card lilac edu sticky-col" data-reveal><h2>${e.title}</h2><p class="place">${e.place}</p><p class="small">${e.detail}</p></div><div class="stack" style="--gap:1.25rem;--i:1" data-reveal><h2 class="h2-sm">${x.title}</h2>${list(x.items)}</div></div>`,
    { tone: 'haze' },
  );
};

/* Other teachers; only built when the academy has some. */
const teachersBlock = () => {
  if (!DATA.teachers.length) return '';
  const cards = DATA.teachers
    .map((x, i) => `<li class="card" data-reveal style="--i:${i % 3}"><h3>${esc(x.name)}</h3><p>${esc(t(x.ru, x.kk))}</p></li>`)
    .join('');
  return section(`<ul class="grid c3">${cards}</ul>`, { tone: 'deep', head: { title: teachers().title } });
};

/* A short note about the MyQamar app. */
const qamarBlock = () => {
  const q = qamar();
  return section(
    `<div class="qnote" data-reveal><img class="app-logo" src="img/${q.logo.img}.webp" width="${q.logo.width}" height="${q.logo.height}" alt="" loading="lazy"><div class="stack" style="--gap:.6rem"><h2>${q.title}</h2><p>${q.lead}</p></div>${btn(q.cta.to, q.cta.label, { arrow: true })}</div>`,
    { tone: 'haze' },
  );
};

export default () => {
  const p = founderPage();
  const n = nameMeaning();
  return {
    title: p.title,
    description: p.lead,
    html:
      innerHead({ ...p, word: n.ar }) +
      nameBlock(n) +
      versesBlock(n) +
      storyBlock() +
      careerBlock() +
      booksSection('paper') +
      teachersBlock() +
      qamarBlock() +
      closing(),
    mount: (root, { signal }) => mountGallery(root, signal),
  };
};
