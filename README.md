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
academy/         the academy app for teachers and students (see below)
tests/           smoke.mjs, e2e.test.mjs, a11y.mjs, landing.test.mjs, academy-*.test.mjs (headless Chrome through playwright-core)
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

## Academy app

`academy/` is a separate product: the cabinet of the academy for teachers and students, meant for its own address
(for example academy.swadreef.com). A Node server with SQLite, no other services and no runtime dependencies.

What it does: the teacher adds a student and sends her a personal link; the student chooses a password, sees her lessons,
does homework and records her reading; the teacher listens, marks moments, answers in text or voice. Plus the schedule,
groups, attendance, paid lessons, the reading passport, files, and the 3D mouth viewer. Russian and Kazakh.

| For the student                                                                          | For the teacher                                                                        |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Reading diary: a stopwatch, a daily goal, days in a row                                  | Sees how much each student reads at home                                               |
| Surahs by heart: what to repeat today, with growing pauses                               | Hears a surah and accepts it, all of it or a part                                      |
| Letter trainer: ten questions, difficult letters lead to the 3D model                    | Sees which letters each student still mixes up                                         |
| "I cannot come" with up to three other times                                             | Accepts one of them with one press, the lesson moves                                   |
| Announcements on the first page                                                          | Writes to everybody or to one group, sees who has read it                              |
| Lessons in the phone's calendar: a file, or an address the calendar asks again by itself | The same, plus school breaks: every lesson between two dates is cancelled and returned |
| Certificates and a month's progress on one sheet, to print or save as PDF                | Gives certificates; a monthly report with income, attendance and a table for Excel     |
|                                                                                          | Ready WhatsApp texts: the lesson, homework, a finished package                         |

```
academy/
  core/       the rules and the database: every request is answered here (runs in Node and, for the demo, in the browser)
  server/     the web server: cookies, uploads, the built app, commands
  src/        the screens (Preact + htm, text as t('русский', 'қазақша') pairs)
  demo/       answers the same requests inside the browser on SQLite WebAssembly, for GitHub Pages
  build.mjs   makes dist/ (the app) and, with --demo, dist-demo/
```

```bash
npm run academy:demo   # the app with invented people in a throwaway database, http://localhost:8775
npm run academy:test   # rules, server, both roles in a browser, looks and accessibility, the demo
```

### Running it for real

It needs one small machine with a disk that is kept (GitHub Pages cannot run it, it shows only the demo).

```bash
docker build -t academy .
docker run -d --restart unless-stopped -p 127.0.0.1:8775:8775 -v academy:/data \
  -e BASE_URL=https://academy.example.com -e TRUST_PROXY=1 academy
docker logs <container>   # the first start prints a link: open it to create the head teacher's account
```

Without Docker: Node 24 or newer, `npm ci && npm run academy:build && npm run academy:start`. Put a reverse proxy with HTTPS in
front (Caddy, nginx): browsers allow the microphone only over HTTPS. nginx needs `client_max_body_size 26m`.

| Variable      | Default                 | Meaning                                                                    |
| ------------- | ----------------------- | -------------------------------------------------------------------------- |
| `BASE_URL`    | `http://localhost:8775` | the public address; with https the session cookie becomes secure           |
| `DATA_DIR`    | `academy/data`          | the database and the recordings                                            |
| `PORT`/`HOST` | `8775` / `127.0.0.1`    | where it listens                                                           |
| `TRUST_PROXY` | off                     | `1` when a proxy in front sets `X-Forwarded-For` (limits on sign-in tries) |

- Backup: `node academy/server/index.mjs backup copy.db` while it runs, and copy `DATA_DIR/files` too.
- Update: start the new version on the same `DATA_DIR`. If the database has to change, a copy of the old one is left there first,
  as `before-update-<version>.db`.
- A teacher forgot her password: `node academy/server/index.mjs link <her phone or email>` prints a new link.
