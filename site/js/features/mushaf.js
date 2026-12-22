/* The mushaf page reader: pages turn right to left like the printed book, with a full-screen reading mode. */
import { mushaf } from '../content/app.js';
import { $, $$, esc, icon, out } from '../ui.js';

/* The reader and the full-screen view share one position, `at`: 0 is the first page of the book.
   "Next" is on the left and a swipe to the right turns forward, because Arabic is read from right to left. */

const label = (p) => `<b>${esc(p.title)}</b><span>${esc(p.surahs)}</span>`;

const nav = (L, cls = 'round-btn') =>
  `<button type="button" class="${cls}" data-mu="1" aria-label="${esc(L.next)}">${icon('left')}</button><div class="mu-title" data-mu-title aria-live="polite"></div><button type="button" class="${cls}" data-mu="-1" aria-label="${esc(L.prev)}">${icon('right')}</button>`;

export const mushafHtml = () => {
  const { pages, labels: L, full } = mushaf();
  const slides = pages
    .map((p, i) => {
      const im = p.image;
      return `<div class="mu-slide"><button type="button" data-mu-full="${i}" aria-label="${esc(p.openLabel)}"><img src="img/${im.img}.webp" width="${im.width}" height="${im.height}" alt="${esc(im.alt)}" loading="lazy" draggable="false"></button></div>`;
    })
    .join('');
  return `<div class="mu" data-mushaf><div class="mu-bar">${nav(L)}</div><div class="mu-view" tabindex="0" role="group" aria-label="${esc(L.strip)}" data-mu-view><div class="mu-track">${slides}</div></div><div class="mu-foot"><span class="mu-count" data-mu-count></span><span class="mu-dots" aria-hidden="true">${pages.map(() => '<i></i>').join('')}</span></div><p class="hint">${L.hint}</p>${out(full.href, `<span>${esc(full.label)}</span>${icon('out')}`, { class: 'link' })}</div>`;
};

const fullHtml = (L) =>
  `<div class="mu-full-bar">${nav(L)}<span class="mu-full-tools"><button type="button" class="round-btn" data-mu-zoom="-1" aria-label="${esc(L.zoomOut)}"><span aria-hidden="true">&minus;</span></button><button type="button" class="round-btn" data-mu-zoom="1" aria-label="${esc(L.zoomIn)}"><span aria-hidden="true">+</span></button><button type="button" class="round-btn" data-mu-close aria-label="${esc(L.close)}">${icon('close')}</button></span></div><div class="mu-stage" tabindex="0" data-mu-stage><img draggable="false" loading="lazy" alt=""></div>`;

/** Fire `step(+1 | -1)` when the pointer travelled further than `min` px sideways between down and up. */
const swipe = (el, min, step, signal, allowed = () => true) => {
  let x0 = null;
  el.addEventListener('pointerdown', (e) => (x0 = e.isPrimary && allowed() ? e.clientX : null), { signal });
  el.addEventListener(
    'pointerup',
    (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0;
      x0 = null;
      if (Math.abs(dx) <= min) return;
      el.dataset.swiped = '1';
      step(dx > 0 ? 1 : -1);
    },
    { signal },
  );
  // a swipe that began on a page must not also open it
  el.addEventListener(
    'click',
    (e) => {
      if (!el.dataset.swiped) return;
      delete el.dataset.swiped;
      e.preventDefault();
      e.stopPropagation();
    },
    { signal, capture: true },
  );
};

let keptPage = 0; // the page the reader is on: survives a language switch

export const mountMushaf = (root, signal) => {
  const box = $('[data-mushaf]', root);
  if (!box) return;
  const { pages, labels: L } = mushaf();
  const view = $('[data-mu-view]', box);
  const slides = $$('.mu-slide', box);
  const dots = $$('.mu-dots i', box);
  let at = keptPage;
  let zoom = 1;

  const dialog = document.createElement('dialog');
  dialog.className = 'mu-full';
  dialog.setAttribute('aria-label', L.strip);
  dialog.innerHTML = fullHtml(L);
  document.body.append(dialog);
  const stage = $('[data-mu-stage]', dialog);
  const big = $('img', stage);

  /* Size of the full-screen picture: the page fitted into the stage, times the zoom. */
  const fit = () => {
    const { width, height } = pages[at].fullImage;
    const pad = 2 * parseFloat(getComputedStyle(stage).paddingTop); // the page sits inside the stage's padding
    const w = Math.min(stage.clientWidth - pad, ((stage.clientHeight - pad) * width) / height);
    big.style.setProperty('--fit', `${w * zoom}px`);
    stage.toggleAttribute('data-zoomed', zoom > 1);
  };

  const paint = () => {
    keptPage = at;
    const p = pages[at];
    view.style.setProperty('--at', at);
    slides.forEach((s, i) => (s.inert = i !== at));
    dots.forEach((d, i) => d.classList.toggle('on', i === at));
    $('[data-mu-count]', box).textContent = `${at + 1} / ${pages.length}`;
    $$('[data-mu-title]', root).forEach((el) => (el.innerHTML = label(p)));
    $$('[data-mu-title]', dialog).forEach((el) => (el.innerHTML = label(p)));
    for (const scope of [box, dialog]) {
      $$('[data-mu]', scope).forEach((b) => b.setAttribute('aria-disabled', String(!pages[at + Number(b.dataset.mu)])));
    }
    const f = p.fullImage;
    big.src = `img/${f.img}.webp`;
    big.width = f.width;
    big.height = f.height;
    big.alt = f.alt;
    fit();
  };

  const go = (step) => {
    if (!pages[at + step]) return;
    at += step;
    zoom = 1;
    stage.scrollTo(0, 0);
    paint();
  };

  const setZoom = (z) => {
    zoom = Math.min(4, Math.max(1, z));
    fit();
  };

  const openFull = (i) => {
    if (i !== at) {
      at = i;
      zoom = 1;
      paint();
    }
    dialog.showModal();
    fit();
    stage.focus({ preventScroll: true });
  };

  const turn = (e) => {
    // The book opens to the left: the left arrow goes forward
    if (e.key === 'ArrowLeft') go(1);
    else if (e.key === 'ArrowRight') go(-1);
    else if (dialog.open && (e.key === '+' || e.key === '=')) setZoom(zoom * 1.5);
    else if (dialog.open && (e.key === '-' || e.key === '_')) setZoom(zoom / 1.5);
    else return;
    e.preventDefault();
  };

  const clicks = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.mu) {
      if (b.getAttribute('aria-disabled') !== 'true') go(Number(b.dataset.mu));
    } else if (b.dataset.muFull) openFull(Number(b.dataset.muFull));
    else if (b.dataset.muZoom) setZoom(zoom * (b.dataset.muZoom === '1' ? 1.5 : 1 / 1.5));
    else if ('muClose' in b.dataset) dialog.close();
  };

  box.addEventListener('click', clicks, { signal });
  dialog.addEventListener('click', clicks, { signal });
  box.addEventListener('keydown', turn, { signal });
  // zoomed in, the arrows are left to the browser so that they pan the page
  dialog.addEventListener('keydown', (e) => (zoom === 1 || !e.key.startsWith('Arrow')) && turn(e), { signal });
  swipe(view, 50, go, signal);
  swipe(stage, 70, go, signal, () => zoom === 1);
  addEventListener('resize', fit, { signal });
  dialog.addEventListener(
    'close',
    () => {
      zoom = 1;
      paint();
      $(`[data-mu-full="${at}"]`, box)?.focus();
    },
    { signal },
  );
  signal.addEventListener('abort', () => {
    dialog.close();
    dialog.remove();
  });

  paint();
};
