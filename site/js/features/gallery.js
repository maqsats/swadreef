/* Pictures of the academy's own pages and books: two sections and the large view in the shared sheet dialog. */
import { books, pagesRoll, zoomLabel } from '../content/method.js';
import { controls } from '../content/shell.js';
import { $, esc, icon, section } from '../ui.js';

/* One picture with its caption; the picture is a button that opens it large. */
const shot = (item, i) => {
  const { image, title, text } = item;
  const label = `${zoomLabel()}: ${image.alt}`;
  const data = `data-zoom data-src="img/${esc(image.img)}.webp" data-title="${esc(title)}" data-alt="${esc(image.alt)}" data-w="${image.width}" data-h="${image.height}"`;
  return `<li data-reveal style="--i:${i % 4}"><figure class="shot"><button type="button" class="shot-btn" ${data} aria-haspopup="dialog" aria-label="${esc(label)}"><img src="img/${esc(image.img)}.webp" width="${image.width}" height="${image.height}" alt="${esc(image.alt)}" loading="lazy"><span class="shot-zoom" aria-hidden="true">${icon('expand')}</span></button><figcaption><h3>${title}</h3><p class="small muted">${text}</p></figcaption></figure></li>`;
};

/* Heading, lead and the grid of pictures of one block. */
const gallery = ({ title, lead, items }, kind, tone) =>
  section(`<ul class="shots ${kind}">${items.map(shot).join('')}</ul>`, { tone, head: { title, lead, split: true } });

/* Section "Pages of our lessons". */
export const pagesRollSection = (tone = 'paper') => gallery(pagesRoll(), 'pages', tone);

/* Section "Books of the academy". */
export const booksSection = (tone = 'paper') => gallery(books(), 'books', tone);

/* The large view: header with title and close button, then the picture. */
const fill = (sheet, b) => {
  const close = esc(controls().closeDialog);
  sheet.innerHTML = `<div class="sheet-head"><h2 id="sheet-title">${esc(b.dataset.title)}</h2><button type="button" class="round-btn" data-sheet-zoom aria-pressed="false" aria-label="${esc(zoomLabel())}">${icon('plus')}</button><button type="button" class="round-btn" data-sheet-close aria-label="${close}">${icon('close')}</button></div><div class="sheet-body"><img class="zoom-img" src="${esc(b.dataset.src)}" width="${esc(b.dataset.w)}" height="${esc(b.dataset.h)}" alt="${esc(b.dataset.alt)}"></div>`;
  sheet.setAttribute('aria-labelledby', 'sheet-title');
  sheet.classList.add('sheet-wide');
};

/* Put the shared dialog back the way other pages expect it. */
/* Enlarge the picture inside the dialog or fit it again. Arabic pages start at the right, so that is where the view opens. */
const zoom = (sheet) => {
  const body = $('.sheet-body', sheet);
  const button = $('[data-sheet-zoom]', sheet);
  const on = body.classList.toggle('zoomed');
  button.setAttribute('aria-pressed', String(on));
  button.innerHTML = icon(on ? 'minus' : 'plus');
  if (on) body.scrollLeft = body.scrollWidth;
};

const reset = (sheet) => {
  sheet.classList.remove('sheet-wide');
  sheet.removeAttribute('aria-labelledby');
};

/** Make the pictures inside `root` open large in the shared dialog; focus goes back to the picture on close. */
export const mountGallery = (root, signal) => {
  const sheet = $('#sheet');
  if (!sheet) return;
  let opener = null;

  root.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest('[data-zoom]');
      if (!b) return;
      opener = b;
      fill(sheet, b);
      sheet.showModal();
    },
    { signal },
  );
  sheet.addEventListener(
    'click',
    (e) => {
      if (e.target.closest('[data-sheet-close]')) return sheet.close();
      if (e.target.closest('[data-sheet-zoom], .zoom-img')) zoom(sheet);
    },
    { signal },
  );
  sheet.addEventListener(
    'close',
    () => {
      if (!sheet.classList.contains('sheet-wide')) return;
      reset(sheet);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      opener = null;
    },
    { signal },
  );
  // Leaving the page (or switching the language) must not leave the picture open.
  signal.addEventListener('abort', () => {
    if (!sheet.classList.contains('sheet-wide')) return;
    reset(sheet);
    if (sheet.open) sheet.close();
  });
};
