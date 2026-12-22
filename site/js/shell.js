/* The frame around every page: top bar, full-screen menu, footer and the phone dock. */
import { getLang } from './i18n.js';
import { a11y, end, footer, header, instagram, menu, topLinks, whatsapp } from './content/shell.js';
import { $, brand, btn, esc, icon, out, to } from './ui.js';

const current = (route, id) => (route === id ? { 'aria-current': 'page' } : {});

const langSwitch = () => {
  const h = header();
  return `<div class="lang" role="group" aria-label="${esc(a11y().language)}">${h.languages
    .map((l) => `<button type="button" data-lang="${l.code}" lang="${l.code}" aria-pressed="${getLang() === l.code}">${l.label}</button>`)
    .join('')}</div>`;
};

const top = (route) => {
  const h = header();
  return `<div class="wrap top-in">${brand()}<nav class="top-nav" aria-label="${esc(a11y().mainNav)}">${topLinks()
    .map((l) => to(l.to, l.label, current(route, l.to)))
    .join(
      '',
    )}</nav><div class="top-side">${langSwitch()}${btn(h.signup.to, h.signup.label, { small: true })}<button type="button" class="menu-btn" data-menu="open" aria-haspopup="dialog" aria-controls="menu" aria-label="${esc(h.menuOpen)}"><span>${h.menuOpen}</span>${icon('menu')}</button></div></div>`;
};

const menuPanel = (route) => {
  const h = header();
  const wa = whatsapp();
  const ig = instagram();
  return `<div class="wrap menu-in"><div class="menu-top">${brand()}${langSwitch()}<button type="button" class="menu-btn" data-menu="close" aria-label="${esc(h.menuClose)}">${icon('close')}</button></div><h2 class="sr" id="menu-title">${h.menuOpen}</h2><nav class="menu-body" aria-labelledby="menu-title">${menu()
    .map(
      (g) =>
        `<div class="menu-group"><h2>${g.title}</h2><ul>${g.links.map((l) => `<li>${to(l.to, l.label, current(route, l.to))}</li>`).join('')}</ul></div>`,
    )
    .join(
      '',
    )}</nav><div class="menu-foot">${btn(h.signup.to, end().cta.label, { arrow: true })}<div class="row" style="--gap:1.5rem">${out(wa.href, `${icon('whatsapp')}<span>${wa.value}</span>`)}${out(ig.href, `${icon('instagram')}<span>${ig.label}</span>`)}</div></div></div>`;
};

const foot = () => {
  const f = footer();
  const m = menu();
  const col = (title, links) =>
    `<nav aria-label="${esc(title)}"><h2>${title}</h2><ul>${links.map((l) => `<li>${to(l.to, l.label)}</li>`).join('')}</ul></nav>`;
  const privacy = f.links.find((l) => l.to === 'privacy');
  return `<div class="wrap"><div class="foot-in"><div class="foot-about">${brand()}<p>${f.about}</p><div class="actions">${btn(f.signup.to, f.signup.label, { kind: 'sun', small: true, arrow: true })}</div></div>${col(m[0].title, f.programs)}${col(m[1].title, [...m[0].links.filter((l) => l.to !== 'programs'), ...m[1].links])}<div><h2>${m[2].title}</h2><ul>${m[2].links.map((l) => `<li>${to(l.to, l.label)}</li>`).join('')}<li>${out(f.whatsapp.href, `${f.whatsapp.label} ${f.whatsapp.value}`)}</li><li>${out(f.instagram.href, `${f.instagram.label} ${f.instagram.value}`)}</li></ul></div></div><div class="foot-base"><span>© ${new Date().getFullYear()} Swadreef Academy</span>${to(privacy.to, privacy.label)}</div></div><span class="foot-word" lang="ar" aria-hidden="true">بَيِّنَة</span>`;
};

const dock = () => {
  const wa = whatsapp();
  return `${btn(end().cta.to, end().cta.label, { kind: 'sun', arrow: true })}${out(wa.href, icon('whatsapp'), { class: 'round', 'aria-label': 'WhatsApp' })}`;
};

/** Draw the whole frame for the given route in the current language. */
export const renderShell = (route) => {
  document.documentElement.lang = getLang();
  $('[data-skip]').textContent = a11y().skip;
  $('#top').innerHTML = top(route);
  $('#menu').innerHTML = menuPanel(route);
  $('#foot').innerHTML = foot();
  $('#dock').innerHTML = dock();
  $('#dock').setAttribute('aria-label', a11y().dock);
};
