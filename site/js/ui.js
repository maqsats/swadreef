/* Small HTML builders shared by every page. Each returns a string; pages are assembled from them. */

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const attrs = (o = {}) =>
  Object.entries(o)
    .filter(([, v]) => v !== false && v !== null && v !== undefined)
    .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${esc(v)}"`))
    .join('');

const PATHS = {
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  back: '<path d="M20 12H5M11 6l-6 6 6 6"/>',
  up: '<path d="M12 20V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 4v15M6 13l6 6 6-6"/>',
  out: '<path d="M7 17L17 7M8 7h9v9"/>',
  menu: '<path d="M4 8h16M4 16h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  left: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  right: '<path d="M9.5 5.5L16 12l-6.500 6.500"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.500V12l3 2"/>',
  lock: '<rect x="5" y="10.500" width="14" height="9.500" rx="2.500"/><path d="M8 10.500V8a4 4 0 018 0v2.500"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  replay: '<path d="M4 12a8 8 0 108-8H7M10 1L7 4l3 3"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  gift: '<rect x="4" y="10.500" width="16" height="9.500" rx="2"/><path d="M3 7h18v3.500H3zM12 7v13M12 7c-1.500-4-6.500-3.500-5 0M12 7c1.500-4 6.500-3.500 5 0"/>',
  instagram:
    '<rect x="3.500" y="3.500" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="16.800" cy="7.200" r=".7" fill="currentColor" stroke="none"/>',
  whatsapp:
    '<path d="M4 20l1.300-4.200A8 8 0 1112 20a8 8 0 01-3.800-1L4 20z"/><path d="M9.300 8.800c-.4 2.600 2.900 5.900 5.700 5.900.7 0 1.300-.5 1.500-1.200l-1.700-1-.9.800c-1-.4-2-1.400-2.500-2.500l.8-.900-1-1.700c-.800.100-1.500.300-1.900.600z" fill="currentColor" stroke="none"/>',
};

/** Line icon by name. Decorative by default. */
export const icon = (name, cls = '') =>
  `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ''}</svg>`;

/** The academy sign: a four-point star over two waves. */
export const mark = () =>
  `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M24 3c1.500 9.500 4 12.500 13.500 14.500C28 19.500 25.500 22.500 24 32c-1.500-9.500-4-12.500-13.500-14.500C20 15.500 22.500 12.500 24 3z" fill="currentColor"/><path d="M6 36.500c7-3 13-1 18 3 5-4 11-6 18-3M9.500 43.500c5.500-2 10.500-1 14.500 3 4-4 9-5 14.500-3" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>`;

export const brand = () => `<a class="brand" href="#home">${mark()}<span>Swadreef <i>Academy</i></span></a>`;

/** Arabic inside a sentence. */
export const ar = (text, extra = '') => `<span lang="ar" dir="rtl"${extra}>${text}</span>`;

/** Link to another page of the site. */
export const to = (route, html, o = {}) => `<a href="#${route}"${attrs(o)}>${html}</a>`;

/** Link that leaves the site. */
export const out = (href, html, o = {}) => `<a href="${esc(href)}" target="_blank" rel="noopener"${attrs(o)}>${html}</a>`;

/**
 * Button-styled link. `target` is a route id, or { href } for an outside link.
 * kind: '' | 'ghost' | 'sun'; small: compact size; arrow: trailing arrow; lead: leading icon name.
 */
export const btn = (target, label, { kind = '', small = false, arrow = false, lead = '', ...rest } = {}) => {
  const cls = ['btn', kind, small && 'sm'].filter(Boolean).join(' ');
  const inner = `${lead ? icon(lead) : ''}<span>${label}</span>${arrow ? icon('arrow', 'arrow') : ''}`;
  return typeof target === 'string' ? to(target, inner, { class: cls, ...rest }) : out(target.href, inner, { class: cls, ...rest });
};

export const textLink = (route, label) => to(route, `<span>${label}</span>${icon('arrow')}`, { class: 'link' });

export const list = (items, cls = 'checks') => `<ul class="${cls}">${items.map((x) => `<li>${x}</li>`).join('')}</ul>`;

export const chips = (items, cls = '') => `<ul class="chips">${items.map((x) => `<li class="chip ${cls}">${x}</li>`).join('')}</ul>`;

export const glyph = (text, { tone = '', size = '', plain = false } = {}) =>
  `<span class="glyph ${tone}${plain ? ' plain' : ''}"${size ? ` style="--glyph:${size}"` : ''} aria-hidden="true"${plain ? '' : ' lang="ar"'}>${text}</span>`;

export const stats = (items) =>
  `<dl class="stats" style="--n:${items.length}">${items.map(([v, l]) => `<div><dt>${v}</dt><dd>${l}</dd></div>`).join('')}</dl>`;

/** Heading group of a section. level 2 by default. */
export const secHead = ({ eyebrow = '', title, lead = '', center = false, split = false, extra = '', id = '' }) =>
  `<div class="sec-head${center ? ' center' : ''}${split ? ' split' : ''}" data-reveal>${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h2${id ? ` id="${id}"` : ''}>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}${extra}</div>`;

/** Page section. tone: paper | haze | deep | night. */
export const section = (body, { tone = 'paper', cls = '', id = '', narrow = false, head = null, label = '' } = {}) =>
  `<section class="sec ${tone === 'night' ? 'night' : `tone-${tone}`}${cls ? ` ${cls}` : ''}"${id ? ` id="${id}"` : ''}${label ? ` aria-label="${esc(label)}"` : ''}><div class="wrap${narrow ? ' narrow' : ''}">${head ? secHead(head) : ''}${body}</div></section>`;

/** Top of an inner page. back: { to, label } */
export const pageHead = ({ back = null, eyebrow = '', title, lead = '', actions = '', aside = '' }) =>
  `<section class="page-head"><div class="glow"></div><div class="wrap">${back ? to(back.to, `${icon('back')}<span>${back.label}</span>`, { class: 'back' }) : ''}${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h1>${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}${actions ? `<div class="actions">${actions}</div>` : ''}${aside}</div></section>`;

/** Ayah or hadith: Arabic, translation, source. */
export const ayah = ({ ar: text, translation, source = '' }) =>
  `<figure class="ayah"><blockquote class="quran" lang="ar" dir="rtl">${text}</blockquote><figcaption><span>${translation}</span>${source ? `<cite>${source}</cite>` : ''}</figcaption></figure>`;

/** Accordion of questions. Only one stays open at a time where the browser supports it. */
export const accordion = (items, name = 'acc') =>
  `<div class="acc">${items
    .map(([q, a]) => `<details name="${name}"><summary>${q}</summary><div class="acc-body">${a}</div></details>`)
    .join('')}</div>`;

/** Sideways scroller with its own previous / next buttons. */
export const scroller = (itemsHtml, { label, col = '' }) =>
  `<div class="scroller" tabindex="0" role="group" aria-label="${esc(label)}"${col ? ` style="--col:${col}"` : ''} data-scroller>${itemsHtml}</div>`;

export const scrollerNav = (prev, next) =>
  `<div class="scroller-nav"><button type="button" class="round-btn" data-scroll="-1" aria-label="${esc(prev)}">${icon('left')}</button><button type="button" class="round-btn" data-scroll="1" aria-label="${esc(next)}">${icon('right')}</button></div>`;

/** Closing invitation block used at the end of most pages. */
export const invite = ({ title, lead = '', actions }) =>
  section(
    `<div class="invite night" data-reveal><h2>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}<div class="actions">${actions}</div></div>`,
    {},
  );

/** Announce a change to screen-reader users. */
export const say = (text) => {
  const live = document.getElementById('live');
  if (!live) return;
  live.textContent = '';
  requestAnimationFrame(() => (live.textContent = text));
};

export const $ = (q, root = document) => root.querySelector(q);
export const $$ = (q, root = document) => [...root.querySelectorAll(q)];
