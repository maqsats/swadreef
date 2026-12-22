# Swadreef Academy website

A static site with no build step. Russian and Kazakh, hash-routed (`#home`, `#programs`, `#contact` ...).

```
site/            the website: serve this folder as is
  index.html       the frame: meta, fonts, stylesheets, empty header / main / footer
  css/
    tokens.css       colours, fonts, sizes, radii. Change the look here.
    base.css         reset, type, layout helpers, section backgrounds
    components.css   buttons, cards, chips, forms, accordion, dialogs
    shell.css        top bar, full-screen menu, footer, phone dock
    pages.css        home page
    marketing.css    about, programmes, method, founder, reviews, FAQ
    lessons.css      lesson pages, 3D mouth viewer, letter map
    tools.css        level test, enrolment form, time slots, cabinet, app page
  js/
    app.js           router: loads a page, switches language, restores scroll
    routes.js        the list of pages
    i18n.js          t('русский', 'қазақша') and the current language
    store.js         per-tab state (quiz progress, form choices)
    ui.js, parts.js  small HTML helpers and blocks shared by pages
    shell.js         draws the top bar, menu and footer
    content/         every text and number on the site, nothing else
    pages/           one file per page: takes content, returns HTML
    features/        interactive parts: quiz, form, slots, cabinet, mushaf, viewer
    engine/          WebGL code of the 3D mouth model
  img/             images
  front.json, mouth.json   3D model geometry
  cabinet.json     encrypted student records
landing/         the landing, a separate one-page product (see below)
tests/           smoke.mjs, e2e.test.mjs, a11y.mjs, landing.test.mjs (headless Chrome through playwright-core)
original/        the single-file version this was rebuilt from, kept for reference
brand/           logo work: final/ is the logo kit (PNG), renders/ and the numbered SVGs are the earlier options
```

## Run and test

```bash
npm install
npm run serve          # http://127.0.0.1:8771
npm test               # smoke test of all 28 pages in both languages, then the end-to-end flows
node tests/a11y.mjs    # axe accessibility scan of every page, phone and desktop
npm run format         # prettier
```

The tests use the Chrome installed on the machine and start their own server. The smoke test also takes an address,
for example `node tests/smoke.mjs http://127.0.0.1:8771/`.

## Changing content

All texts are `t('русский', 'қазақша')` pairs in `site/js/content/`. Pages never contain text of their own.

| I want to change...                                  | File in `site/js/content/`                                    |
| ---------------------------------------------------- | ------------------------------------------------------------- |
| phone, Instagram, free time slots, reviews, teachers | `site.js`                                                     |
| prices, payment rules, gift certificate              | `pricing.js`                                                  |
| the four programmes                                  | `programs.js`                                                 |
| home page texts                                      | `home.js`, `practice.js`                                      |
| menu, footer, page titles, small labels              | `shell.js`                                                    |
| sample lessons                                       | `lessons.js`, `rules.js`, `makhraj.js`                        |
| level test questions                                 | `quiz.js`                                                     |
| enrolment form                                       | `enroll.js`                                                   |
| FAQ, founder, method, about, reviews page            | `faq.js`, `founder.js`, `method.js`, `about.js`, `reviews.js` |
| MyQamar page, cabinet labels and the demo cabinet    | `app.js`, `cabinet.js`                                        |

## Adding a page

1. Write `site/js/pages/<name>.js` that exports `default (id) => ({ title, description, html, mount })`.
   `mount(root, { signal })` attaches listeners; pass `{ signal }` to each so they are removed on the next page.
2. Add it to `site/js/routes.js`.
3. Put its texts in `site/js/content/`.

## Things that must not change

- localStorage keys: `sw-lang` (language), `sw-code` (remembered cabinet code), `sw-hw-<id>-<n>` (homework ticks).
  Returning students rely on them.
- The cabinet crypto in `features/cabinet.js` (PBKDF2 + AES-GCM): `cabinet.json` is produced by the academy's
  own generator and must keep opening.
- Route names. They are public links.

## The landing

A one-page site for people who have just heard of the academy: who teaches, the programmes, how a lesson goes,
prices, reviews, questions, and a short form that writes a WhatsApp request. It is built to plain HTML, so search
engines and link previews see every word, and each language has its own address.

```
landing/
  content.mjs      what the page says. Academy facts come from site/js/content, landing-only texts are here
  build.mjs        writes dist/: one HTML page per language, plus the privacy page
  src/css/         tokens.css (colours, type, glass), glass.css (the material), layout.css, sections.css
  src/landing.js   the small script: top bar, menu, review arrows, the WhatsApp request
  src/img/         images, favicon and the link preview (og.jpg)
  dist/            the built site: upload this folder as is (generated, do not edit)
  dist-artifact/   the same site for the preview on claude.ai (npm run landing:artifact, generated)
```

| Address            | Page               |
| ------------------ | ------------------ |
| `/`                | landing in Russian |
| `/kk/`             | landing in Kazakh  |
| `/privacy.html`    | privacy, Russian   |
| `/kk/privacy.html` | privacy, Kazakh    |

```bash
npm run landing:build   # writes landing/dist
npm run landing:serve   # http://127.0.0.1:8773
npm run landing:test    # builds, then checks the HTML, every screen size, the form and accessibility
```

Prices, phone, free time slots, reviews, programmes and FAQ are shared with the full site, so change them in
`site/js/content/` and rebuild the landing. The public address is `SITE_URL` in `landing/content.mjs`; canonical
links, language alternates and the link preview are built from it. The page works without JavaScript: every
button is a real link and the request button opens WhatsApp with a greeting.

## The demo cabinet

`academy/` is a separate product: a demo cabinet for students and teachers, meant for its own address (for example academy.swadreef.com). It reuses the landing's look and the full site's 3D mouth viewer.

- `npm run academy:build` builds `academy/dist` (static files, any host works).
- `npm run academy:serve` serves it on http://127.0.0.1:8774.
- `npm run academy:test` builds and runs `tests/academy.test.mjs`.

It has no server: people and records are invented (`academy/src/data.js`) and changes are kept in the visitor's browser. A real cabinet needs sign-in, a database, file and audio upload, and the lesson link.
