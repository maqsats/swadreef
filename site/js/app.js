/* Start-up, navigation between pages and everything that is shared by all of them. */
import { boot } from './hot.js';
import { getLang, setLang } from './i18n.js';
import { ROUTES, routeFromHash } from './routes.js';
import { renderShell } from './shell.js';
import { meta, pageError, whatsapp } from './content/shell.js';
import { patch } from './store.js';
import { $, $$, out } from './ui.js';

const root = document.documentElement;
const main = $('#main');
const menu = $('#menu');
const dock = $('#dock');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

let route = null; // id of the page on screen
let live = null; // AbortController of the page on screen; aborting removes its listeners
let turn = 0; // guards against a slow page arriving after a newer one
let byLink = false; // the next hash change comes from a click inside the site
let pending = null; // { clicked, first } of a navigation whose page is still loading
const scrollOf = new Map(); // last scroll position per page, for Back and Forward
/* Pages where the floating sign-up bar would cover the controls the visitor is using */
const NO_DOCK = new Set(['contact', 'test', 'cabinet', 'makhraj']);

/* ───── Page rendering ───── */

const errorPage = () => {
  const e = pageError();
  const wa = whatsapp();
  return {
    title: e.title,
    html: `<section class="page-head"><div class="wrap"><h1>${e.title}</h1><p class="lead">${e.text}${out(wa.href, e.phone, { class: 'link' })}</p></div></section>`,
  };
};

const setMeta = (id, page) => {
  const m = meta();
  document.title = id === 'home' ? m.homeTitle : page.title + m.titleSuffix;
  const text = id === 'home' ? m.homeDescription : m.descriptionPrefix + (page.description || page.title);
  $('meta[name="description"]').setAttribute('content', text.replace(/<[^>]+>/g, ''));
};

/* Blocks rise in as they scroll into view. After a language switch they are already in place, so nothing blinks. */
const reveal = (settled) => {
  if (!observer) return;
  $$('[data-reveal]', main).forEach((el) => (settled ? el.classList.add('seen') : observer.observe(el)));
};

const observer =
  'IntersectionObserver' in window && !reduceMotion.matches
    ? new IntersectionObserver(
        (entries) =>
          entries.forEach((e) => {
            if (!e.isIntersecting) return;
            e.target.classList.add('seen');
            observer.unobserve(e.target);
          }),
        { rootMargin: '0px 0px -8% 0px' },
      )
    : null;
if (observer) root.classList.add('js-reveal');

/**
 * Show the page for the current address.
 * keep: stay at the same scroll position (language switch). first: initial load.
 */
const show = async ({ keep = false, first = false } = {}) => {
  const id = routeFromHash(location.hash);
  if (location.hash && location.hash.slice(1) !== id) history.replaceState(null, '', `#${id}`);
  const mine = ++turn;
  /* A language switch that lands while a page is still loading finishes that navigation instead of keeping the old page's scroll */
  const carried = keep ? pending : null;
  if (carried) {
    keep = false;
    first = carried.first;
  }
  const clicked = carried ? carried.clicked : byLink;
  byLink = false;
  pending = { clicked, first };

  let page;
  try {
    const mod = await ROUTES[id]();
    page = mod.default(id);
  } catch (err) {
    console.error(err);
    page = errorPage();
  }
  if (mine !== turn) return;
  pending = null;

  const y = keep ? scrollY : clicked || first ? 0 : scrollOf.get(id) || 0;
  if (route && !keep) scrollOf.set(route, scrollY);

  const swap = () => {
    /* A view transition runs this a frame later: a newer navigation may have taken over meanwhile */
    if (mine !== turn) return;
    live?.abort();
    live = new AbortController();
    route = id;
    if (menu.open) menu.close();
    renderShell(id);
    main.innerHTML = page.html;
    setMeta(id, page);
    try {
      page.mount?.(main, { signal: live.signal, id });
    } catch (err) {
      console.error(err);
    }
    reveal(keep);
    scrollTo(0, y);
    updateChrome();
    if (clicked) main.focus({ preventScroll: true });
  };

  if (!keep && !first && document.startViewTransition && !reduceMotion.matches) {
    /* The browser rejects `ready` when a newer transition replaces this one; that is expected, not an error */
    document.startViewTransition(swap).ready.catch(() => {});
  } else swap();
};

/* ───── Language ───── */

const switchLang = (code, button) => {
  if (code === getLang()) return;
  setLang(code);
  const inMenu = menu.contains(button);
  const reopen = menu.open;
  show({ keep: true }).then(() => {
    if (reopen && inMenu) menu.showModal();
    const scope = reopen && inMenu ? menu : $('#top');
    $(`[data-lang="${code}"]`, scope)?.focus({ preventScroll: true });
  });
};

/* ───── Top bar shadow and phone dock ───── */

let ticking = false;
const updateChrome = () => {
  ticking = false;
  root.classList.toggle('scrolled', scrollY > 8);
  const nearEnd = scrollY + innerHeight > document.documentElement.scrollHeight - 220;
  const on = !NO_DOCK.has(route) && scrollY > innerHeight * 0.55 && !nearEnd;
  dock.classList.toggle('on', on);
  /* Off-screen is not enough: a hidden dock must also leave the tab order and the accessibility tree */
  dock.inert = !on;
};
addEventListener(
  'scroll',
  () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(updateChrome);
  },
  { passive: true },
);
addEventListener('resize', updateChrome, { passive: true });

/* ───── Clicks shared by every page ───── */

document.addEventListener('click', (e) => {
  const el = e.target.closest('a, button');
  if (!el) return;

  if (el.dataset.lang) return switchLang(el.dataset.lang, el);

  if (el.dataset.menu === 'open') return menu.showModal();
  if (el.dataset.menu === 'close') return menu.close();

  if (el.dataset.scroll) {
    const box = el.closest('[data-scroll-box]') || el.closest('section') || document;
    const track = $('[data-scroller]', box);
    if (track) {
      const step = (track.firstElementChild?.getBoundingClientRect().width || track.clientWidth * 0.8) + 16;
      track.scrollBy({ left: step * Number(el.dataset.scroll), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }
    return;
  }

  if (el.hasAttribute('data-skip')) {
    e.preventDefault();
    main.focus();
    return;
  }

  const href = el.tagName === 'A' ? el.getAttribute('href') : null;
  if (!href || !href.startsWith('#')) return;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;

  // A sign-up link can carry the programme and format it should pre-select.
  if (el.dataset.prefill) {
    try {
      const p = JSON.parse(el.dataset.prefill);
      const fields = {};
      if (Number.isInteger(p.program) && p.program >= 0) fields.program = p.program;
      if (Number.isInteger(p.format) && p.format >= 0) fields.format = p.format;
      patch('enroll', fields);
    } catch {
      /* a broken hint must not break the link */
    }
  }

  const target = routeFromHash(href);
  if (target === route) {
    e.preventDefault();
    if (menu.open) menu.close();
    scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    return;
  }
  byLink = true;
});

// Arrow keys move a focused sideways scroller by one card.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const track = e.target.closest?.('[data-scroller]');
  if (!track || e.target !== track) return;
  e.preventDefault();
  const step = (track.firstElementChild?.getBoundingClientRect().width || 300) + 16;
  track.scrollBy({ left: e.key === 'ArrowRight' ? step : -step, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
});

// A click on the dimmed area around a sheet closes it.
$('#sheet').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) e.currentTarget.close();
});

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
addEventListener('hashchange', () => show());
boot(() => show({ first: true }));
