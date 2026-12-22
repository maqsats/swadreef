/* The 3D mouth and throat with the 17 articulation points: side and front WebGL models, the throat close-up and the controls. */
import { makhrajAreas, makhrajPoints, makhrajViewer } from '../content/makhraj.js';
import { $, $$, esc, icon } from '../ui.js';
import { gest } from '../engine/gestures.js';
import { createMouthModel } from '../engine/model-mouth.js';
import { createFrontModel } from '../engine/model-front.js';
import { zoomBus } from '../engine/zoom-bus.js';

const MAX_ZOOM = 5;
const STEP = 1.6;

/* Where the visitor left the viewer: kept while the tab lives, so a language switch does not reset it. Another visit starts
   from what it asks for: a page with another point, or a caller that names its visits. */
const kept = { visit: null, point: 0, front: false, closeup: true, lip: 0 };

const startPoint = ({ initialPoint = 0, initialLip = 0, visit = initialPoint } = {}) => {
  if (kept.visit !== visit) {
    const n = Number(initialPoint);
    Object.assign(kept, { visit, point: Number.isInteger(n) && n >= 0 && n < 17 ? n : 0, front: initialLip > 0, lip: initialLip });
  }
  return kept.point;
};

const pic = ({ img, alt, width, height }, cls, lazy = false) => {
  const load = lazy ? ' loading="lazy"' : '';
  return `<img class="${cls}" src="img/${esc(img)}.webp" width="${width}" height="${height}" alt="${esc(alt)}"${load} draggable="false">`;
};

/** params { initialPoint }: index of the point selected on load. initialLip: 1 for the rounded lips of wau, shown from the front.
    visit: anything that is new when the viewer should start afresh. */
export const makhrajViewerHtml = (params = {}) => {
  const v = makhrajViewer();
  const pts = makhrajPoints();
  const i = startPoint(params);
  const p = pts[i];
  const area = p.area;
  const areas = makhrajAreas()
    .map((a) => `<button type="button" class="chip" data-area="${a.id}" aria-pressed="${a.id === area}">${a.name}</button>`)
    .join('');
  const keys = pts
    .map(
      (x) =>
        `<button type="button" class="mx-key" data-point="${x.index}" aria-pressed="${x.index === i}" lang="ar"${x.area === area ? '' : ' hidden'}>${x.letters}</button>`,
    )
    .join('');
  const views = v.views
    .map(
      (x) =>
        `<button type="button" data-view="${x.id}" aria-pressed="false"${x.onlyForArea ? ` data-only="${x.onlyForArea}"` : ''}>${x.label}</button>`,
    )
    .join('');
  const lips = v.lipVariants.options
    .map((o) => `<button type="button" data-lip="${o.id}" aria-pressed="${o.id === 0}" lang="ar">${o.letters}</button>`)
    .join('');
  const counter = esc(v.counter.replace('{n}', String(i + 1)));
  const round = (attr, label, svg, extra = '') =>
    `<button type="button" class="round-btn" ${attr} aria-label="${esc(label)}"${extra}>${svg}</button>`;

  // The picture: still image, the two canvases (added on mount), throat close-up, marker, note and the buttons over it
  const stage = [
    '<div class="mx-stage" data-stage data-view="side" data-side="idle" data-front="idle">',
    pic(v.mouthImage, 'mx-still'),
    `<div class="mx-throat" data-throat><div class="mx-throat-in">${pic(v.throatImage, 'mx-throat-img', true)}`,
    `<i class="mx-band" data-band="${i}"></i></div></div>`,
    `<div class="mx-pin" data-pin aria-hidden="true"><b lang="ar" data-pin-letters>${p.letters}</b></div>`,
    `<div class="mx-msg" data-msg><p role="status" data-msg-text></p><button type="button" class="btn sm" data-retry hidden>${v.retry}</button></div>`,
    `<div class="seg mx-lips" data-lips hidden>${lips}</div>`,
    `<div class="mx-zoom">${round('data-zoom="1"', v.zoomIn, icon('plus'))}${round('data-zoom="-1"', v.zoomOut, icon('minus'), ' disabled')}</div>`,
    '</div>',
  ].join('');

  // The chosen point on a dark card, then the area and letter picker
  const info = [
    `<div class="mx-info"><p class="mx-count"><span data-count>${counter}</span></p>`,
    `<p class="mx-letters" lang="ar" dir="rtl" data-letters>${p.letters}</p>`,
    `<div class="mx-text" aria-live="polite"><h3 data-name>${p.name}</h3><p data-hint>${p.hint}</p></div>`,
    `<div class="mx-nav">${round('data-step="-1"', v.prev, icon('left'))}<span class="mx-bar" aria-hidden="true"><i data-bar></i></span>`,
    `${round('data-step="1"', v.next, icon('right'))}</div></div>`,
  ].join('');
  const pick = `<div class="mx-pick"><div class="mx-areas">${areas}</div><div class="mx-keys" dir="rtl">${keys}</div></div>`;

  return [
    '<div class="mx" data-mx>',
    `<div class="mx-view">${stage}<div class="seg mx-views" data-views>${views}</div><p class="small muted mx-hint">${v.gestureHint}</p></div>`,
    `<div class="mx-panel">${info}${pick}</div>`,
    '</div>',
    `<p class="small muted mx-source">${v.source}</p>`,
  ].join('');
};

/** Wires the viewer rendered by makhrajViewerHtml(); everything stops when `signal` aborts. */
export const mountMakhrajViewer = (root, signal, params = {}) => {
  const box = $('[data-mx]', root);
  if (!box) return;
  const v = makhrajViewer();
  const pts = makhrajPoints();
  const lipPoint = v.lipVariants.point;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = {
    stage: $('[data-stage]', box),
    throat: $('[data-throat]', box),
    band: $('.mx-band', box),
    pin: $('[data-pin]', box),
    pinLetters: $('[data-pin-letters]', box),
    msg: $('[data-msg-text]', box),
    retry: $('[data-retry]', box),
    lips: $('[data-lips]', box),
    zoomIn: $('[data-zoom="1"]', box),
    zoomOut: $('[data-zoom="-1"]', box),
    count: $('[data-count]', box),
    letters: $('[data-letters]', box),
    name: $('[data-name]', box),
    hint: $('[data-hint]', box),
    bar: $('[data-bar]', box),
  };

  let i = startPoint(params);
  let front = kept.front; // the visitor chose the front view
  let closeup = kept.closeup; // throat points open in the close-up until the visitor picks the side view
  let lip = kept.lip; // 0: ba / mim, 1: wau at the lips point
  let inView = false;
  const state = { side: 'idle', front: 'idle' };

  const view = () => (front ? 'front' : pts[i].area === 'throat' && closeup ? 'throat' : 'side');
  const frontIndex = () => (i === lipPoint ? (v.lipVariants.options[lip].frontIndex ?? i) : i);

  const bus = zoomBus();
  const onPin = (x, y) => {
    el.pin.style.setProperty('--x', `${x}%`);
    el.pin.style.setProperty('--y', `${y}%`);
  };
  const setState = (k) => (s) => {
    state[k] = s;
    el.stage.dataset[k] = s;
    paintMessage();
  };
  const side = createMouthModel({ onState: setState('side'), onPin, onZoom: bus.emit, reduced });
  const frontModel = createFrontModel({ onState: setState('front'), onPin, onZoom: bus.emit, reduced });
  el.stage.prepend(side.canvas, frontModel.canvas);
  side.canvas.classList.add('mx-side');
  frontModel.canvas.classList.add('mx-front');

  // The throat close-up is a picture: one finger pans it when zoomed, two fingers zoom.
  const throatZoom = gest(el.throat, {
    signal,
    max: MAX_ZOOM,
    on: (z) => {
      el.throat.style.setProperty('--tz', String(z.z));
      el.throat.style.setProperty('--tx', `${z.x}px`);
      el.throat.style.setProperty('--ty', `${z.y}px`);
      bus.emit();
    },
  });

  const zoomOf = () => ({ side: side.zoom, front: frontModel.zoom, throat: throatZoom })[view()];
  const paintZoom = () => {
    const z = zoomOf().s.z;
    el.zoomIn.disabled = z > MAX_ZOOM - 0.1;
    el.zoomOut.disabled = z < 1.02;
  };
  bus.listen(paintZoom);

  const zoomBy = (k) => {
    const g = zoomOf();
    const z = g.s.z * (k > 0 ? STEP : 1 / STEP);
    let x = 0;
    let y = 0;
    // Zooming in on a model centres on the chosen point, so it stays in the picture.
    if (k > 0 && view() !== 'throat') {
      const [px, py] = (view() === 'front' ? frontModel : side).project();
      x = (px / 100 - 0.5) * el.stage.clientWidth;
      y = (py / 100 - 0.5) * el.stage.clientHeight;
    }
    g.at(z < 1.1 ? 1 : z, x, y);
    paintZoom();
  };

  const paintMessage = () => {
    const vw = view();
    const s = vw === 'front' ? state.front : vw === 'side' ? state.side : 'idle';
    // The side view keeps the still picture when its model fails, as the old site did; only the front view needs the message.
    const text = s === 'loading' ? v.loading : s === 'error' && vw === 'front' ? v.error : '';
    if (el.msg.textContent !== text) el.msg.textContent = text;
    el.retry.hidden = !(s === 'error' && vw === 'front');
    el.stage.dataset.msg = text ? (s === 'error' ? 'error' : 'loading') : '';
  };

  const activate = () => {
    side.setActive(inView && view() === 'side');
    frontModel.setActive(inView && view() === 'front');
  };

  const paint = () => {
    Object.assign(kept, { point: i, front, closeup, lip });
    const p = pts[i];
    const vw = view();
    el.stage.dataset.view = vw;
    $$('button[data-view]', box).forEach((b) => {
      if (b.dataset.only) b.hidden = b.dataset.only !== p.area;
      b.setAttribute('aria-pressed', String(b.dataset.view === vw));
    });
    $$('[data-area]', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.area === p.area)));
    $$('[data-point]', box).forEach((b) => {
      const q = pts[Number(b.dataset.point)];
      b.hidden = q.area !== p.area;
      b.setAttribute('aria-pressed', String(q.index === i));
    });
    el.lips.hidden = !(vw === 'front' && i === lipPoint);
    $$('[data-lip]', box).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.lip) === lip)));
    const pinText = vw === 'front' && i === lipPoint ? v.lipVariants.options[lip].letters : p.letters;
    el.pinLetters.textContent = pinText;
    el.band.dataset.band = String(i);
    el.count.textContent = v.counter.replace('{n}', String(i + 1));
    el.letters.textContent = p.letters;
    el.name.textContent = p.name;
    el.hint.textContent = p.hint;
    el.bar.style.setProperty('--p', String((i + 1) / pts.length));
    paintMessage();
    activate();
    paintZoom();
  };

  // A new pose starts unzoomed, so the visitor does not land on an empty corner of the model.
  const pose = (now) => {
    const fi = frontIndex();
    if (pose.last !== undefined && pose.last !== fi) for (const g of [side.zoom, frontModel.zoom]) if (g.s.z > 1) g.at(1, 0, 0);
    pose.last = fi;
    side.setPose(pts[i].pose, now);
    frontModel.setPose(fi, now);
  };

  const go = (n) => {
    i = (n + pts.length) % pts.length;
    lip = 0;
    pose(false);
    paint();
  };

  box.addEventListener(
    'click',
    (e) => {
      const b = e.target.closest('button');
      if (!b || !box.contains(b)) return;
      const d = b.dataset;
      if (d.area) go(pts.findIndex((p) => p.area === d.area));
      else if (d.point) go(Number(d.point));
      else if (d.step) go(i + Number(d.step));
      else if (d.view) {
        front = d.view === 'front';
        if (!front) closeup = d.view === 'throat';
        paint();
      } else if (d.lip) {
        lip = Number(d.lip);
        pose(false);
        paint();
      } else if (d.zoom) zoomBy(Number(d.zoom));
      else if (b === el.retry) (view() === 'front' ? frontModel : side).retry();
    },
    { signal },
  );

  const io = new IntersectionObserver(
    (entries) => {
      inView = entries.at(-1).isIntersecting;
      activate();
    },
    { rootMargin: '300px' },
  );
  io.observe(el.stage);

  pose(true);
  paint();

  signal.addEventListener('abort', () => {
    io.disconnect();
    side.destroy();
    frontModel.destroy();
  });
};
