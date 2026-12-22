/* Every address of the site. The part after # in the link is the key; each page is loaded only when it is opened. */
const program = () => import('./pages/program.js');
const lesson = () => import('./pages/lesson.js');

export const ROUTES = {
  home: () => import('./pages/home.js'),
  about: () => import('./pages/about.js'),
  programs: () => import('./pages/programs.js'),
  price: () => import('./pages/price.js'),
  method: () => import('./pages/method.js'),
  founder: () => import('./pages/founder.js'),
  topics: () => import('./pages/topics.js'),
  test: () => import('./pages/test.js'),
  qamar: () => import('./pages/qamar.js'),
  cabinet: () => import('./pages/cabinet.js'),
  reviews: () => import('./pages/reviews.js'),
  faq: () => import('./pages/faq.js'),
  contact: () => import('./pages/contact.js'),
  privacy: () => import('./pages/privacy.js'),

  tajweed: program,
  tasheeh: program,
  individual: program,
  group: program,

  makhraj: lesson,
  nun: lesson,
  madd: lesson,
  qalqala: lesson,
  mim: lesson,
  allah: lesson,
  waqf: lesson,
  sifat: lesson,
  joining: lesson,
  mistakes: lesson,
};

/** Route id for whatever is in the address bar; anything unknown leads home. */
export const routeFromHash = (hash) => {
  let id = '';
  try {
    id = decodeURIComponent(hash);
  } catch {
    id = hash;
  }
  id = id.replace(/^#\/?/, '').split(/[?&/]/)[0].toLowerCase();
  return Object.prototype.hasOwnProperty.call(ROUTES, id) ? id : 'home';
};
