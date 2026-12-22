/*
 * Builds the landing into landing/dist: static HTML pages with all text in the markup, one folder per language.
 *
 *   dist/index.html, dist/privacy.html         Russian
 *   dist/kk/index.html, dist/kk/privacy.html   Kazakh
 *   dist/assets/landing.css, landing.js        one stylesheet and one small script, shared
 *   dist/img/                                  images
 *
 * Run: node landing/build.mjs
 *      node landing/build.mjs --artifact   the same site into landing/dist-artifact, for the preview on claude.ai:
 *                                          adds the page summary Claude search reads and keeps typed answers
 *                                          when a new version of the preview loads
 */
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/* The shared content modules look at localStorage when they are imported; Node has none and warns when asked */
Object.defineProperty(globalThis, 'localStorage', { value: undefined, configurable: true });
const { page, SITE_URL } = await import('./content.mjs');

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = join(HERE, 'src');
const ARTIFACT = process.argv.includes('--artifact');
const DIST = join(HERE, ARTIFACT ? 'dist-artifact' : 'dist');
const CSS_FILES = ['tokens.css', 'glass.css', 'layout.css', 'sections.css'];
const LANGS = ['ru', 'kk'];

/* ───── helpers ───── */
const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const plain = (s) =>
  String(s)
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const list = (items, fn) => items.map(fn).join('');
/* House style: a plain dash instead of the long one, everywhere on the page */
const dashes = (html) => html.replace(/\s\u2014\s/g, ' - ').replace(/\u2014/g, '-');
const amountOf = (s) => Number(String(s).replace(/\D/g, ''));
const ext = (href) => `href="${attr(href)}" target="_blank" rel="noopener"`;

const ICONS = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  repeat: '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.6M20 4v4.6h-4.6M20 12a8 8 0 0 1-13.7 5.6L4 15.4M4 20v-4.6h4.6"/>',
  menu: '<path d="M4 8h16M4 16h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  instagram:
    '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.8"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/>',
  /* the WhatsApp mark itself, so it is recognised at a glance */
  whatsapp:
    '<path fill="currentColor" stroke="none" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>',
};
const icon = (name) =>
  `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

/* The academy's mark: a star over two waves */
const MARK =
  '<svg class="mark" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path d="M24 2c1.5 10 4 13 14 15-10 2-12.5 5-14 15-1.5-10-4-13-14-15 10-2 12.5-5 14-15z" fill="currentColor"/><path d="M6 36c7-3 13-1 18 3 5-4 11-6 18-3M9 43c6-2 11-1 15 3 4-4 9-5 15-3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';

/* The liquid lens: bends what is behind the glass. Used only where the browser can apply SVG filters to a backdrop. */
const LENS = `<svg class="defs" width="0" height="0" aria-hidden="true" focusable="false"><filter id="lens" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.009 0.013" numOctaves="2" seed="11" result="noise"/><feGaussianBlur in="noise" stdDeviation="3" result="soft"/><feDisplacementMap in="SourceGraphic" in2="soft" scale="42" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;

/* For the claude.ai preview only (--artifact) */
const SEARCH =
  "Landing page of Swadreef Academy, a women's online Quran academy, in Russian and Kazakh: programmes, how a live lesson goes, prices, reviews, questions and a form that writes a WhatsApp request. Liquid-glass panes over a soft sky and sand aurora, with a minaret photo in the first screen.";
/* Puts typed answers back when a new version of the preview reloads the page (the snippet claude.ai asks for, as is) */
const HOT = String.raw`<script type="module">const h=self.claude?.hot,$=i=>document.getElementById(i),v=e=>/checkbox|radio/.test(e.type)?e.checked:e.value,was={},t={},L=new Promise(r=>addEventListener('DOMContentLoaded',r)).then(()=>document.querySelectorAll('input,textarea,select').forEach(e=>{if(/^[cr]|-o/.test(e.type)||!/[^a-z](file|select-m.*|pass(wd|words?|code|phrase|port)?|pwd|[a-z]*(secret|token)|(api|private)[\W_]*keys?|cc(n.*)?|(credit|debit)?card(n.*)?|cv[vc]|security[\W_]*(code|num.*)|ssn|iban|pin(code)?|t?otp|(account|routing)[\W_]*n(um(ber)?|o)|one-time)[^a-z]/i.test(['',e.type,e.id,e.name,e.autocomplete,e.ariaLabel,e.placeholder,e.labels?.[0]?.textContent,''].join().replace(/[A-Z]+/g,c=>' '+c)))was[e.id]=v(e)}));let n=0;for(const x of['keydown','pointerdown'])addEventListener(x,e=>e.isTrusted&&(n=0),true);addEventListener('input',e=>{t[e.target.id]=1;h?.snapshot(()=>({_:Object.keys(t).filter(i=>i in was&&$(i)).map(i=>[i,was[i],v($(i))]),n:n+1}))},true);h?.ready(async d=>{await L;if((n=d.n|0)<9)d._?.forEach(([i,a,b])=>{const e=$(i),c=e&&v(e);if(e&&was[i]===a&&c!==b)if(b===!!b)e.click();else if(e.value=b,e.value!==b)e.value=c;else for(const x of['input','change'])e.dispatchEvent(new Event(x,{bubbles:true}))})})</script>`;

/* ───── page frame ───── */
const paths = (lang, kind) => {
  const base = lang === 'kk' ? '../' : '';
  const file = kind === 'privacy' ? 'privacy.html' : 'index.html';
  return {
    base,
    file,
    home: kind === 'privacy' ? 'index.html' : '', // anchors on the landing itself, the landing file from the privacy page
    ru: base + file,
    kk: base + 'kk/' + file,
    privacy: 'privacy.html',
    url: (l) => SITE_URL + (l === 'kk' ? 'kk/' : '') + (kind === 'privacy' ? 'privacy.html' : ''),
  };
};

const head = (c, p, { title, description, kind, version }) => {
  const url = p.url(c.lang);
  const landing = kind === 'landing';
  const ld = landing
    ? `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'EducationalOrganization',
        name: 'Swadreef Academy',
        url,
        description: plain(c.meta.homeDescription),
        telephone: '+' + c.enroll.phone,
        sameAs: [c.instagram.href],
        address: { '@type': 'PostalAddress', addressLocality: 'Astana', addressCountry: 'KZ' },
        availableLanguage: ['ru', 'kk'],
        founder: { '@type': 'Person', name: c.founder.name },
        makesOffer: c.prices.cards.map((card) => ({
          '@type': 'Offer',
          name: plain(card.title),
          price: amountOf(card.amount),
          priceCurrency: 'KZT',
        })),
      })}</script>`
    : '';
  return `<!doctype html>
<html lang="${c.lang}" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${attr(title)}</title>
${ARTIFACT ? `<meta name="claude:search" content="${attr(SEARCH)}">\n` : ''}<meta name="description" content="${attr(description)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="ru" href="${p.url('ru')}">
<link rel="alternate" hreflang="kk" href="${p.url('kk')}">
<link rel="alternate" hreflang="x-default" href="${p.url('ru')}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Swadreef Academy">
<meta property="og:title" content="${attr(title)}">
<meta property="og:description" content="${attr(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}img/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="${c.meta.locale}">
<meta property="og:locale:alternate" content="${c.lang === 'kk' ? 'ru_RU' : 'kk_KZ'}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#e9eff5">
<meta name="color-scheme" content="light">
<link rel="icon" href="${p.base}img/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Amiri&family=Amiri+Quran&family=Onest:wght@400..700&display=swap">
${landing ? `<link rel="preload" as="image" href="${p.base}img/h-madina.webp" media="(max-width: 56.24em)" fetchpriority="high"><link rel="preload" as="image" href="${p.base}img/h-madina-w.webp" media="(min-width: 56.25em)" fetchpriority="high">` : ''}
<link rel="stylesheet" href="${p.base}assets/landing.css?v=${version.css}">
<script type="module" src="${p.base}assets/landing.js?v=${version.js}"></script>
${ld}
</head>`;
};

const langSwitch = (c, p) =>
  `<nav class="lang" aria-label="${attr(c.ui.language)}">${[
    ['ru', 'RU', 'Русский'],
    ['kk', 'KZ', 'Қазақша'],
  ]
    .map(
      ([l, short, full]) =>
        `<a href="${p[l]}" hreflang="${l}" lang="${l}"${l === c.lang ? ' aria-current="true"' : ''}><span aria-hidden="true">${short}</span><span class="sr">${full}</span></a>`,
    )
    .join('')}</nav>`;

const header = (c, p) => `<header class="bar" id="bar">
<div class="bar-in glass lens">
<a class="brand" href="${p.home}#top">${MARK}<span>Swadreef <i>Academy</i></span></a>
<nav class="nav" aria-label="${attr(c.ui.sections)}"><ul>${list(c.nav, (l) => `<li><a href="${p.home}${l.href}">${l.label}</a></li>`)}</ul></nav>
<div class="bar-side">${langSwitch(c, p)}<a class="btn sm bar-cta" href="${p.home}#signup">${c.ui.signup}</a><button class="round menu-btn" type="button" popovertarget="menu" aria-label="${attr(c.ui.menuOpen)}">${icon('menu')}</button></div>
</div>
</header>
<div class="menu" id="menu" popover>
<div class="menu-head"><span class="menu-title" aria-hidden="true">${c.ui.menuOpen}</span><button class="round" type="button" popovertarget="menu" popovertargetaction="hide" aria-label="${attr(c.ui.menuClose)}">${icon('close')}</button></div>
<nav aria-label="${attr(c.ui.menuOpen)}"><ul class="menu-links">${list(c.nav, (l) => `<li><a href="${p.home}${l.href}">${l.label}</a></li>`)}</ul></nav>
<a class="btn wide" href="${p.home}#signup">${c.ui.signup}${icon('arrow')}</a>
<div class="menu-foot">${langSwitch(c, p)}<a ${ext(c.whatsapp.href)}>${icon('whatsapp')}<span>${c.whatsapp.phone}</span></a><a ${ext(c.instagram.href)}>${icon('instagram')}<span>${c.instagram.handle}</span></a></div>
</div>`;

const footer = (c, p) => `<footer class="foot">
<div class="wrap"><div class="foot-in glass dark">
<div class="foot-brand"><a class="brand" href="${p.home}#top">${MARK}<span>Swadreef <i>Academy</i></span></a><p>${c.footer.about}</p></div>
<nav aria-label="${attr(c.ui.sections + ', Swadreef Academy')}"><h2>${c.ui.sections}</h2><ul>${list(c.nav, (l) => `<li><a href="${p.home}${l.href}">${l.label}</a></li>`)}</ul></nav>
<div><h2>${c.ui.contacts}</h2><ul><li><a ${ext(c.whatsapp.href)}>${icon('whatsapp')}<span>${c.whatsapp.phone}</span></a></li><li><a ${ext(c.instagram.href)}>${icon('instagram')}<span>${c.instagram.handle}</span></a></li><li><span class="plain">${icon('pin')}<span>${c.form.direct.place}</span></span></li></ul></div>
<div class="foot-base"><span>© ${new Date().getFullYear()} Swadreef Academy</span><a href="${p.privacy}">${c.ui.privacy}</a></div>
</div></div>
</footer>`;

const shell = (c, p, meta, main, extra = '') => `${head(c, p, meta)}
<body>
<a class="skip" href="#main">${c.ui.skip}</a>
${LENS}
<div class="aurora" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
${header(c, p)}
<main id="main" tabindex="-1">
${main}
</main>
${footer(c, p)}
${extra}
</body>
</html>
`;

/* ───── landing sections ───── */
const secHead = ({ eyebrow, title, lead, id, center }) =>
  `<header class="sec-head${center ? ' center' : ''}">${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h2 id="${id}">${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}</header>`;

const prefill = (pf) => `data-prefill="${pf.program},${pf.format}"`;

const hero = (c, p) => {
  const h = c.hero;
  return `<section class="hero" id="top" aria-labelledby="hero-title">
<picture class="hero-photo"><source media="(min-width: 56.25em)" srcset="${p.base}img/h-madina-w.webp" width="2580" height="1500"><img src="${p.base}img/h-madina.webp" width="1080" height="1920" alt="" fetchpriority="high"></picture>
<div class="wrap hero-in">
<div class="hero-card glass dark lens">
<div class="hero-top"><img class="seal" src="${p.base}img/bayyina.svg" alt="" width="84" height="57"><p class="eyebrow">${h.eyebrow}</p></div>
<h1 id="hero-title">${h.title}</h1>
<ul class="tags">${list(h.tags, (x) => `<li>${x}</li>`)}</ul>
<div class="actions"><a class="btn sand lg" href="#signup">${h.primary.label}${icon('arrow')}</a><a class="btn glassy on-dark lg" ${ext(c.whatsapp.href)}>${icon('whatsapp')}<span>WhatsApp</span></a></div>
<dl class="facts">${list(h.facts, (f) => `<div><dt>${f.value}</dt><dd>${f.label}</dd></div>`)}</dl>
</div>
</div>
<a class="scroll-hint" href="#about"><span>${h.scrollHint}</span></a>
</section>`;
};

const about = (c, p) => `<section class="sec" id="about" aria-labelledby="founder-name">
<div class="wrap duo">
<article class="card glass shine founder" data-reveal>
<div class="founder-head"><span class="avatar-seal"><img src="${p.base}img/bayyina.svg" alt="" width="64" height="43"></span><div><h2 class="h3" id="founder-name">${c.founder.name}</h2><p class="role">${c.founder.role}</p></div></div>
<ul class="ticks">${list(c.founder.facts, (f) => `<li>${f}</li>`)}</ul>
<div class="actions"><a class="btn glassy" ${ext(c.instagram.href)}>${icon('instagram')}<span>${c.instagram.handle}</span></a></div>
</article>
<article class="card glass shine tint teach" data-reveal>
<h2 class="h3">${c.teaching.title}</h2>
<ul class="ticks">${list(c.teaching.items, (f) => `<li>${f}</li>`)}</ul>
<div class="langs"><p class="mini">${c.teaching.languagesLabel}</p><ul class="chips">${list(c.teaching.languages, (l) => `<li>${l}</li>`)}</ul></div>
</article>
</div>
</section>`;

const you = (c) => `<section class="sec" id="you" aria-labelledby="you-title">
<div class="wrap">
${secHead({ eyebrow: c.sections.you.eyebrow, title: c.know.title, id: 'you-title' })}
<ul class="grid three">${list(
  c.know.items,
  (i) =>
    `<li class="card glass shine pain" data-reveal><p class="pain-label">${i.label}</p><h3>${i.quote}</h3><p class="pain-fix">${icon('check')}<span>${i.text}</span></p></li>`,
)}</ul>
</div>
</section>`;

const programsSec = (c) => `<section class="sec" id="programs" aria-labelledby="programs-title">
<div class="wrap">
${secHead({ ...c.sections.programs, id: 'programs-title' })}
<div class="grid two">${list(
  c.programs,
  (pr, i) => `<article class="card glass shine prog p${i + 1}" data-reveal>
<p class="prog-ar" lang="ar" dir="rtl" aria-hidden="true">${pr.ar}</p>
<h3>${pr.name}</h3>
<p class="who">${pr.who}</p>
<ul class="ticks">${list(pr.get, (g) => `<li>${g}</li>`)}</ul>
<p class="format">${pr.format}</p>
<dl class="cost">${list(pr.cost, (x) => `<div><dt>${x.amount}</dt><dd>${x.label}</dd></div>`)}</dl>
<a class="btn" href="#signup" ${prefill(pr.prefill)}>${c.ui.signup}${icon('arrow')}</a>
</article>`,
)}</div>
</div>
</section>`;

const how = (c) => `<section class="sec" id="how" aria-labelledby="how-title">
<div class="wrap">
${secHead({ eyebrow: c.sections.how.eyebrow, title: c.lessons.title, lead: c.lessons.lead, id: 'how-title' })}
<ol class="grid three steps">${list(
  c.lessons.steps,
  (s, i) =>
    `<li class="card glass shine step" data-reveal><span class="num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><h3>${s.title}</h3><p>${s.text}</p></li>`,
)}</ol>
<div class="week card glass" data-reveal>
<div class="week-main"><h3>${c.week.title}</h3><ol class="timeline">${list(c.week.steps, (s) => `<li><b>${s.title}</b><span>${s.text}</span></li>`)}</ol></div>
<div class="checkup"><h3>${c.assignment.title}</h3><p>${c.assignment.text}</p><ul class="marks">${list(
  c.assignment.tags,
  (tg) => `<li class="${tg.status === 'ok' ? 'ok' : 'again'}">${icon(tg.status === 'ok' ? 'check' : 'repeat')}<span>${tg.text}</span></li>`,
)}</ul></div>
</div>
</div>
</section>`;

const hadithSec = (c) => `<section class="sec tight" aria-label="${attr(plain(c.hadith.source))}">
<div class="wrap"><figure class="hadith glass card" data-reveal>
<p class="quran" lang="ar" dir="rtl">${c.hadith.ar}</p>
<figcaption><p class="hadith-lead">${c.hadith.lead}</p><p class="hadith-text">${c.hadith.text}</p><cite>${c.hadith.source}</cite></figcaption>
</figure></div>
</section>`;

const priceSec = (c) => `<section class="sec" id="price" aria-labelledby="price-title">
<div class="wrap">
${secHead({ eyebrow: c.sections.price.eyebrow, title: c.prices.title, lead: c.prices.lead, id: 'price-title', center: true })}
<div class="grid three prices">${list(
  c.prices.cards,
  (card, i) => `<article class="card glass shine price${i === 1 ? ' dark lift' : ''}" data-reveal>
<h3>${card.title}</h3>
<p class="amount">${card.was ? `<span class="sr">${card.nowLabel}: </span>` : ''}${card.amount}${card.was ? ` <s><span class="sr">${card.wasLabel}: </span>${card.was}</s>` : ''}</p>
<p class="per">${card.per}</p>
<ul class="dots">${list(card.items, (x) => `<li>${x}</li>`)}</ul>
<a class="btn ${i === 1 ? 'sand' : 'glassy'} wide" href="#signup" ${prefill(card.cta.prefill)}>${card.cta.label}</a>
</article>`,
)}</div>
<aside class="rules card glass" aria-labelledby="rules-title" data-reveal><h3 id="rules-title">${c.payment.title}</h3><ul class="dots">${list(c.payment.items, (x) => `<li>${x}</li>`)}</ul></aside>
</div>
</section>`;

const reviewsSec = (c) => `<section class="sec" id="reviews" aria-labelledby="reviews-title">
<div class="wrap">
<header class="sec-head split"><div><p class="eyebrow">${c.sections.reviews.eyebrow}</p><h2 id="reviews-title">${c.reviewsHead.title}</h2></div><div class="scroller-nav" hidden><button class="round glassy-round" type="button" data-scroll="-1" aria-label="${attr(c.ui.prev)}">${icon('left')}</button><button class="round glassy-round" type="button" data-scroll="1" aria-label="${attr(c.ui.next)}">${icon('right')}</button></div></header>
<div class="scroller" id="reviews-list" tabindex="0" role="region" aria-label="${attr(c.ui.reviewsScroll)}">${list(
  c.reviews,
  (r) =>
    `<figure class="card glass shine quote"><blockquote${r.lang !== c.lang ? ` lang="${r.lang}"` : ''}>${list(r.text, (x) => `<p>${x}</p>`)}</blockquote><figcaption><span class="avatar" aria-hidden="true">${r.name[0]}</span><span><b>${r.name}</b><small>${r.role}</small></span></figcaption></figure>`,
)}</div>
</div>
</section>`;

const faqSec = (c) => `<section class="sec" id="faq" aria-labelledby="faq-title">
<div class="wrap faq">
<div>${secHead({ eyebrow: c.sections.faq.eyebrow, title: c.sections.faq.title, lead: c.sections.faq.lead, id: 'faq-title' })}<a class="btn glassy" ${ext(c.whatsapp.href)}>${icon('whatsapp')}<span>${c.sections.faq.cta}</span></a></div>
<div class="acc card glass">${list(c.faq, (q) => `<details name="faq"><summary>${q.q}</summary><p>${q.a}</p></details>`)}</div>
</div>
</section>`;

const radio = (name, i, label, checked) =>
  `<label class="pill"><input type="radio" id="${name}-${i}" name="${name}" value="${i}"${checked ? ' checked' : ''}><span>${label}</span></label>`;

const signupSec = (c) => {
  const f = c.form;
  const q = (n, title, body, extra = '') =>
    `<fieldset class="q"${extra}><legend><span class="qn" aria-hidden="true">${n}</span>${title}</legend>${body}</fieldset>`;
  const recap = [
    ['program', f.result.recap.program, f.options.program[2]],
    ['format', f.result.recap.format, f.options.format[2]],
    ['language', f.result.recap.language, f.options.language[c.enroll.defaultLanguage]],
    ['time', f.result.recap.time, f.result.recap.timeEmpty],
  ];
  return `<section class="sec" id="signup" aria-labelledby="signup-title">
<div class="wrap">
${secHead({ ...c.sections.signup, id: 'signup-title', center: true })}
<div class="enroll">
<form class="card glass enroll-form" id="enroll" novalidate>
${q(1, f.questions.program, `<div class="pills">${list(f.options.program, (o, i) => radio('program', i, o, i === 2))}</div>`)}
${q(2, f.questions.format, `<div class="pills">${list(f.options.format, (o, i) => radio('format', i, o, i === 2))}</div>`)}
${q(3, f.questions.language, `<div class="pills">${list(f.options.language, (o, i) => radio('language', i, o, i === c.enroll.defaultLanguage))}</div>`)}
${q(
  4,
  f.questions.time,
  `<div class="slots" data-slots>${list(
    f.free,
    (d) =>
      `<div class="slot-day"><p class="slot-name">${f.weekdays[d.day]}</p><div class="pills">${list(
        d.times,
        (h) =>
          `<label class="pill time"><input type="checkbox" id="slot-${d.day}-${h.replace(':', '')}" name="slot" value="${d.day}|${h}" aria-label="${attr(f.weekdays[d.day] + ', ' + h)}"><span>${h}</span></label>`,
      )}</div></div>`,
  )}<p class="hint">${f.picker.hint}</p></div>
<p class="group-note" data-group hidden>${f.group.note}</p>
<div class="field"><label for="other" data-label-group="${attr(f.group.label)}">${c.ui.otherTime}</label><input class="input" id="other" name="other" type="text" autocomplete="off" placeholder="${attr(f.picker.otherPlaceholder)}"></div>`,
)}
${q(
  5,
  f.contactTitle,
  `<div class="field"><label for="name">${f.fields.name.label}</label><input class="input" id="name" name="name" type="text" autocomplete="given-name"></div>
<div class="field"><label for="contact">${f.fields.contact.label}</label><input class="input" id="contact" name="contact" type="text" autocomplete="tel"></div>`,
)}
</form>
<aside class="enroll-side">
<div class="recap card glass dark lens">
<h3>${f.result.title}</h3>
<dl class="recap-list">${list(recap, ([k, label, value]) => `<div><dt>${label}</dt><dd data-r="${k}">${value}</dd></div>`)}</dl>
<p class="recap-price" data-r="price">${f.price}</p>
<a class="btn sand wide lg" id="send" ${ext(`https://wa.me/${c.enroll.phone}?text=${encodeURIComponent(c.enroll.greeting)}`)}>${icon('whatsapp')}<span>${f.result.send}</span></a>
<button class="text-btn" type="button" id="copy" hidden>${icon('copy')}<span>${f.result.copy}</span></button>
<p class="note">${f.result.note}</p>
<p class="copy-status" id="copy-status" role="status"></p>
<textarea class="input copy-text" id="copy-text" readonly hidden aria-label="${attr(c.ui.messageLabel)}"></textarea>
</div>
<div class="card glass direct">
<h3>${f.direct.title}</h3>
<ul class="contact-list"><li><a ${ext(f.direct.whatsapp.href)}>${icon('whatsapp')}<span><small>WhatsApp</small>${f.direct.whatsapp.label}</span></a></li><li><a ${ext(f.direct.instagram.href)}>${icon('instagram')}<span><small>Instagram</small>${f.direct.instagram.label}</span></a></li><li><span class="plain">${icon('pin')}<span>${f.direct.place}</span></span></li></ul>
<h3>${f.next.title}</h3>
<ol class="next">${list(f.next.items, (x) => `<li>${x}</li>`)}</ol>
</div>
</aside>
</div>
</div>
</section>`;
};

const endSec = (c, p) => `<section class="sec end" aria-labelledby="end-title">
<div class="end-texture" aria-hidden="true"></div>
<div class="wrap"><div class="invite glass dark lens" data-reveal>
<img class="seal" src="${p.base}img/bayyina.svg" alt="" width="96" height="65" loading="lazy">
<h2 id="end-title">${c.end.title}</h2>
<p class="lead">${c.end.lead}</p>
<div class="actions"><a class="btn sand lg" href="#signup">${c.end.cta.label}${icon('arrow')}</a><a class="btn glassy on-dark lg" ${ext(c.instagram.href)}>${icon('instagram')}<span>${c.instagram.handle}</span></a></div>
</div></div>
</section>`;

const landing = (c, version) => {
  const p = paths(c.lang, 'landing');
  const main = [hero, about, you, programsSec, how, hadithSec, priceSec, reviewsSec, faqSec, signupSec, endSec]
    .map((s) => s(c, p))
    .join('\n');
  const data = `<script type="application/json" id="enroll-data">${JSON.stringify({ ...c.enroll, copied: c.ui.copied, copyFailed: c.ui.copyFailed }).replace(/</g, '\\u003c')}</script>`;
  return shell(
    c,
    p,
    { title: plain(c.meta.homeTitle), description: plain(c.meta.homeDescription), kind: 'landing', version },
    main,
    data + (ARTIFACT ? HOT : ''),
  );
};

const privacyPage = (c, version) => {
  const p = paths(c.lang, 'privacy');
  const main = `<section class="sec page"><div class="wrap narrow"><article class="card glass prose">
<a class="back" href="${p.home}">${icon('left')}<span>${c.ui.home}</span></a>
<h1>${c.privacy.title}</h1>
<p class="lead">${c.privacy.lead}</p>
<ul class="dots">${list(c.privacy.items, (x) => `<li>${x}</li>`)}</ul>
</article></div></section>`;
  return shell(
    c,
    p,
    {
      title: plain(c.privacy.title) + ' | Swadreef Academy',
      description: plain(c.privacy.lead + ' ' + c.privacy.items[0]),
      kind: 'privacy',
      version,
    },
    main,
  );
};

/* ───── build ───── */
const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);

const build = async () => {
  await rm(DIST, { recursive: true, force: true });
  await mkdir(join(DIST, 'assets'), { recursive: true });
  await mkdir(join(DIST, 'kk'), { recursive: true });

  const css = (await Promise.all(CSS_FILES.map((f) => readFile(join(SRC, 'css', f), 'utf8')))).join('\n');
  const js = await readFile(join(SRC, 'landing.js'), 'utf8');
  await writeFile(join(DIST, 'assets', 'landing.css'), css);
  await writeFile(join(DIST, 'assets', 'landing.js'), js);
  await cp(join(SRC, 'img'), join(DIST, 'img'), { recursive: true });
  const version = { css: hash(css), js: hash(js) };

  for (const lang of LANGS) {
    const c = page(lang);
    const dir = lang === 'kk' ? join(DIST, 'kk') : DIST;
    await writeFile(join(dir, 'index.html'), dashes(landing(c, version)));
    await writeFile(join(dir, 'privacy.html'), dashes(privacyPage(c, version)));
  }
  console.log('landing built:', DIST);
};

await build();
