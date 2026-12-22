/* Pinch, double-tap and pan gestures plus the zoom matrix used by the 3D models and the throat close-up. */

/**
 * Zoom and pan state of one element, driven by touch, pen, mouse and ctrl + wheel.
 * o.on(state) runs after every zoom change; o.drag(dx, dy) turns one-finger moves into rotation instead of panning;
 * o.down() runs when a pointer touches; o.signal removes every listener when it aborts.
 */
export const gest = (el, o) => {
  const s = { z: 1, x: 0, y: 0 },
    P = new Map(),
    max = o.max || 5,
    opt = { signal: o.signal };
  let lt = 0,
    mv = 0,
    pd = 0,
    mx = 0,
    my = 0;
  const lim = () => {
    const w = (el.clientWidth / 2) * (s.z - 1),
      h = (el.clientHeight / 2) * (s.z - 1);
    s.x = Math.max(-w, Math.min(w, s.x));
    s.y = Math.max(-h, Math.min(h, s.y));
  };
  const at = (z, x, y) => {
    z = Math.max(1, Math.min(max, z));
    s.x = x - ((x - s.x) * z) / s.z;
    s.y = y - ((y - s.y) * z) / s.z;
    s.z = z;
    lim();
    o.on(s);
  };
  const rel = (e) => {
    const r = el.getBoundingClientRect();
    return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2];
  };
  const two = () => {
    const [a, b] = [...P.values()];
    return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  el.addEventListener(
    'pointerdown',
    (e) => {
      if (e.target.closest('button')) return;
      P.set(e.pointerId, rel(e));
      mv = 0;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* capture is a nicety: the gesture still works without it */
      }
      if (P.size === 2) [pd, mx, my] = two();
      o.down?.();
    },
    opt,
  );
  el.addEventListener(
    'pointermove',
    (e) => {
      const p = P.get(e.pointerId);
      if (!p) return;
      const q = rel(e),
        dx = q[0] - p[0],
        dy = q[1] - p[1];
      P.set(e.pointerId, q);
      mv += Math.abs(dx) + Math.abs(dy);
      if (P.size === 2) {
        const [d, x, y] = two();
        s.x += x - mx;
        s.y += y - my;
        at((s.z * d) / (pd || d), x, y);
        pd = d;
        mx = x;
        my = y;
        mv = 99;
      } else if (o.drag) o.drag(dx, dy, s);
      else if (s.z > 1) {
        s.x += dx;
        s.y += dy;
        lim();
        o.on(s);
      }
    },
    opt,
  );
  const up = (e) => {
    if (!P.delete(e.pointerId)) return;
    if (e.type === 'pointerup' && !P.size && mv < 8) {
      const n = Date.now(),
        q = rel(e);
      if (n - lt < 320) {
        at(s.z > 1.2 ? 1 : 2.5, q[0], q[1]);
        lt = 0;
      } else lt = n;
    }
  };
  el.addEventListener('pointerup', up, opt);
  el.addEventListener('pointercancel', up, opt);
  // The page must not scroll or zoom while two fingers pinch or while the picture is zoomed in.
  const stop = (e) => {
    if ((e.touches.length > 1 || s.z > 1.02) && e.cancelable) e.preventDefault();
  };
  el.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length > 1 && e.cancelable) e.preventDefault();
    },
    { passive: false, signal: o.signal },
  );
  el.addEventListener('touchmove', stop, { passive: false, signal: o.signal });
  el.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const q = rel(e);
      at(s.z * Math.exp(-e.deltaY * 0.01), q[0], q[1]);
    },
    { passive: false, signal: o.signal },
  );
  return { s, at, lim };
};

/** Camera matrix with the zoom and pan of a gesture state applied. */
export const zmat = (o, s, w, h) => {
  const X = (2 * s.x) / w,
    Y = (-2 * s.y) / h;
  for (let c = 0; c < 4; c++) {
    o[c * 4] = o[c * 4] * s.z + X * o[c * 4 + 3];
    o[c * 4 + 1] = o[c * 4 + 1] * s.z + Y * o[c * 4 + 3];
  }
  return o;
};
