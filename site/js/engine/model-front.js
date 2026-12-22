/* WebGL model of the mouth seen from the front (geometry in front.json, the tongue is built on the fly). */
import { gest, zmat } from './gestures.js';

const zz = [-72, -61, -50, -40, -30, -21];
/* Per pose: height of the tongue back at six points, tip [z, y], tip width, edges up, jaw, lips [close, lower to teeth, round],
   marker of the point [x, y, z], view pitch; index 18 (added below) is the opacity of the upper teeth. 17 = lips point with wau. */
const P = [
  [-16, -11, -9, -9, -9.5, -10, -13.5, -10.5, 9, 0, 0, 0, 0, 0, 0, -3, -42, 0.1],
  [-16, -11, -9, -9, -9.5, -10, -13.5, -10.5, 9, 0, 0, 0, 0, 0, 0, -13, -66, 0.16],
  [-10, -8, -9, -10, -10, -10.5, -14, -11, 9, 0, 0, 0, 0, 0, 0, -6, -66, 0.14],
  [4, 8, 1, -6, -9, -10, -14, -11, 9, 0, 0, 0, 0, 0, 0, 9, -63, -0.02],
  [6, 15, 13, 1, -7, -9.5, -14, -11, 9, 0, 0, 0, 0, 0, 0, 13, -57, -0.06],
  [-6, 6, 19, 15, 0, -7, -14, -11, 9, 0, 0, 0, 0, 0, 0, 19, -47, -0.1],
  [-12, -4, 7, 17, 18.5, 4, -13.5, -9, 9, 1, 0, 0, 0, 0, 0, 18, -30, -0.14],
  [-9, -1, 3, 3, 2, -1, -16, -2, 9, 6, 0, 0, 0, 0, 18, 3.5, -34, -0.04],
  [-14, -8, -6, -4, 0, 7, -14.5, 11.5, 11, 1, 0, 0, 0, 0, 7, 12, -13, -0.26],
  [-14, -8, -6, -5, -1, 7, -14, 12, 7.5, 1, 0, 0, 0, 0, 0, 13, -12, -0.26],
  [-14, -8, -6, -5, -1, 8, -17.5, 14.5, 7, 1, 0, 0, 0, 0, 0, 15, -15.5, -0.3],
  [-12, -6, -4, -3, 0, 6, -12.8, 8.5, 8.5, 1, 1, 0, 0, 0, 0, 9.5, -11, -0.22],
  [-12, -6, -3, -1, 1, -1.5, -13, -5.5, 8.5, 1.5, 4, 0, 0, 0, 0, -4, -12, 0.06],
  [-14, -8, -6, -5, -4.5, -3, -3.4, 1, 9, 0, 3, 0, 0, 0, 0, -0.5, -3.5, 0.06],
  [-16, -11, -9, -9, -9.5, -10, -13.5, -10.5, 9, 0, 3, 0, 1, 0, 0, 0, -2, 0.06],
  [-16, -11, -9, -9, -9.5, -10, -13.5, -10.5, 9, 0, 6, 1, 0, 0, 0, -1, 3, 0.06],
  [-14, -8, -6, -5, -1, 7, -14, 12, 7.5, 1, 0, 0, 0, 0, 0, 28, 9, -0.12],
  [-4, 2, 1, -5, -9, -10, -14, -11, 9, 0, 4, 0.5, 0, 1, 0, 0, 7, 0.06],
];
P.forEach((p, i) => (p[18] = (i > 7 && i < 12) || i === 16 ? 0.38 : 1));

const VS = `attribute vec3 p;attribute vec3 n;attribute vec4 c;attribute float e;uniform mat4 M;uniform mat3 R;uniform vec4 J;uniform float S;uniform float K;varying vec3 N;varying vec3 V;varying vec3 O;varying vec4 C;varying float E;
void main(){vec3 p0=p*K;vec3 q=p0;q.x*=S;vec3 nn=vec3(n.x*S,n.yz);O=q;E=e;if(e<2.5){float b=-.0135*q.x*q.x,f=q.z-b,a=sqrt(max(0.,1.-q.x*q.x/676.)),Hu=8.5*a,Hl=12.*a;
float low=e>1.5?1.:(e>.5?0.:smoothstep(2.,-9.,q.y));q.y+=J.x*low;
if(e<.5){float fr=smoothstep(-12.,-6.5,f),jy=mix(J.y,1.,J.w*smoothstep(7.,21.,abs(p0.x))),u=step(0.,p0.y),k=u>.5?exp(-pow(max(0.,p0.y-Hu)/11.,2.)):exp(-pow(max(0.,-p0.y-Hl)/10.,2.));
float ov=1.1+1.*(1.-a),up=-min(p0.y,Hu)-1.-.5*a-ov*step(Hu,p0.y)*.6,dn=min(-p0.y,Hl)-1.+.4*a-J.x*low+ov*step(Hl,-p0.y)*.6;q.y+=fr*k*(u>.5?up*jy:dn*jy);
q.y+=fr*k*(1.-u)*J.z*(Hl+.6-J.x);q.z-=fr*k*(1.-u)*J.z*2.6*a;
float w=fr*exp(-pow(length(vec2(p0.x/30.,p0.y/22.)),4.));q.x*=1.-.42*J.w*w;q.z+=J.w*w*(5.+.0075*p0.x*p0.x);}}
N=R*nn;V=q;C=c;gl_Position=M*vec4(q,1.);}`;
const FS = `precision highp float;varying vec3 N;varying vec3 V;varying vec3 O;varying vec4 C;varying float E;uniform vec4 G;uniform mat3 R;uniform float T;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*57.);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 m=normalize(N);vec3 c=C.rgb;float ao=C.a,wet=0.,f=O.z+.0135*O.x*O.x;
if(E>2.5){float t=ns(O.xz*2.6),t2=ns(O.xz*.9);float tp=smoothstep(.385,.44,c.g);m=normalize(m+vec3(t-.5,(t2-.5)*.6,0.)*.34*mix(.12,1.,tp));c*=mix(1.,.86+.2*t+.08*t2,tp);c=mix(c,vec3(.93,.62,.62),(1.-tp)*.55*exp(-O.x*O.x*1.3));wet=.75;}
else if(E<.5){float li=smoothstep(.2,.06,abs(c.g-.42))*smoothstep(-9.,-5.,f);float cr=ns(vec2(O.x*1.5,O.y*.12+3.));m=normalize(m+vec3((cr-.5)*.2*li,0.,0.));c*=1.-.06*li*cr;wet=mix(.12,.5,li);if(f<-6.)wet=.6;c*=.97+.05*ns(O.xy*3.);}else{wet=.8;ao=mix(ao,1.,.45);}
vec3 l=normalize(vec3(-.35,.62,.75)),l2=normalize(vec3(.1,-.15,1.));float d=max(0.,dot(m,l)*.8+.2),d2=max(0.,dot(m,l2));
c=c*c;vec3 a=mix(vec3(.16,.05,.05),vec3(1.),ao);float dp=smoothstep(-78.,-16.,V.z);
vec3 o=c*(.20+.78*d*mix(.45,1.,ao)+.34*d2)*a*mix(.3,1.,dp);o+=c*vec3(.10,.02,.015)*(1.-ao);
vec3 hv=normalize(l+vec3(0.,0.,1.)),h2=normalize(l2+vec3(0.,0.,1.));o+=wet*dp*ao*(vec3(.30)*pow(max(dot(m,hv),0.),46.)+vec3(.13)*pow(max(dot(m,h2),0.),70.));
float g=G.w*exp(-pow(distance(V,G.xyz)/5.2,2.));o=mix(o,vec3(.18,.42,.95),g*.62);
float q=length(vec2(O.x/41.,(O.y-1.)/41.5)),al=E>.5&&E<1.5?T:E>.5?1.:1.-smoothstep(.8,.99,pow(pow(abs(O.x/42.),3.2)+pow(abs((O.y-.5)/41.),3.2),.3125));gl_FragColor=vec4(sqrt(clamp(o,0.,1.))*al,al);}`;

const bin = (x) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0)).buffer;
const cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/**
 * The front model. Nothing is fetched or drawn until setActive(true).
 * onState('loading' | 'ready' | 'error'), onPin(x%, y%) where the marker of the point is on the canvas, onZoom() after a zoom change.
 */
export const createFrontModel = ({ onState = () => {}, onPin = () => {}, onZoom = () => {}, reduced = false } = {}) => {
  let gl,
    pr,
    parts = [],
    tg,
    un = {},
    ready = 0,
    load = 0,
    raf = 0,
    last = 0,
    active = false,
    dead = false,
    data = null;
  const st = { yaw: 0, pitch: 0.06, ty: 0, tp: 0.06, cur: [...P[0]], to: [...P[0]] };
  const ac = new AbortController();
  const signal = ac.signal;
  const cv = document.createElement('canvas');
  cv.className = 'mx-canvas';
  cv.setAttribute('aria-hidden', 'true');

  const kick = () => {
    if (active && !dead) raf ||= requestAnimationFrame(frame);
  };
  const G = gest(cv, {
    signal,
    on: () => {
      kick();
      onZoom();
    },
    drag: (dx, dy) => {
      st.ty = Math.max(-0.55, Math.min(0.55, st.ty + dx * 0.007));
      st.tp = Math.max(-0.45, Math.min(0.5, st.tp + dy * 0.006));
      kick();
    },
  });

  /* The tongue: cross-sections along the midline. */
  const A = 46,
    B = 40,
    tv = new Float32Array((A + 1) * (B + 1) * 3),
    tn = new Float32Array((A + 1) * (B + 1) * 3),
    tc = new Uint8Array((A + 1) * (B + 1) * 4);
  const tongue = (u) => {
    const K = [...zz.map((z, i) => [z, u[i]]), [u[6], u[7]]],
      W = [13, 15.5, 18, 18.6, 17.5, 14.5, u[8]],
      H = [20, 20, 19, 16, 12.5, 8, 4.6],
      n = K.length,
      g = (a, i, t) => {
        const q = (k) => a[Math.max(0, Math.min(n - 1, k))];
        return cat(q(i - 1), q(i), q(i + 1), q(i + 2), t);
      },
      Z = K.map((k) => k[0]),
      Y = K.map((k) => k[1]);
    for (let i = 0; i <= A; i++) {
      const v = i / A,
        r = v < 0.8 ? (v / 0.8) * 0.86 : 0.86 + (1 - Math.pow(1 - (v - 0.8) / 0.2, 1.7)) * 0.14,
        x = r * (n - 1),
        k = Math.min(n - 2, x | 0),
        t = x - k,
        z = g(Z, k, t),
        y = g(Y, k, t),
        e = 0.02,
        x2 = Math.min(n - 1, x + e),
        k2 = Math.min(n - 2, x2 | 0),
        x1 = Math.max(0, x - e),
        k1 = Math.min(n - 2, x1 | 0);
      let dz = g(Z, k2, x2 - k2) - g(Z, k1, x1 - k1),
        dy = g(Y, k2, x2 - k2) - g(Y, k1, x1 - k1);
      const L = Math.hypot(dz, dy) || 1;
      dz /= L;
      dy /= L;
      const q = Math.max(0, (r - 0.8) / 0.2),
        s = Math.sqrt(Math.max(0, 1 - Math.pow(q, 2.4))),
        w = g(W, k, t) * s,
        h = g(H, k, t),
        c = -h * 0.42;
      for (let j = 0; j <= B; j++) {
        const a = (j / B) * Math.PI * 2,
          co = Math.cos(a),
          si = Math.sin(a),
          o = (i * (B + 1) + j) * 3,
          ab = Math.abs(co);
        let hh =
          si >= 0
            ? 2.6 * (Math.pow(si, 0.8) - 1) + u[9] * ab * ab * ab * (1 - q) - 0.9 * Math.exp(-co * co * 22) * (1 - q * 0.8)
            : -2.6 + u[9] * ab * ab * ab * (1 - q) - (h - 2.6) * Math.pow(-si, 0.75);
        hh = c + (hh - c) * s;
        tv[o] = w * Math.sign(co) * Math.pow(ab, 0.86);
        tv[o + 1] = y + dz * hh + u[10];
        tv[o + 2] = z - dy * hh;
        const m = (i * (B + 1) + j) * 4,
          un = Math.max(0, -si),
          l = Math.min(1, Math.max(0, (z + 74) / 58));
        tc[m] = 218 - 14 * un;
        tc[m + 1] = 118 - 24 * un;
        tc[m + 2] = 118 - 8 * un;
        tc[m + 3] = 255 * (0.28 + 0.72 * l) * (1 - 0.42 * un);
      }
    }
    for (let i = 0; i <= A; i++)
      for (let j = 0; j <= B; j++) {
        const f = (a, b) => (Math.max(0, Math.min(A, a)) * (B + 1) + ((b + B) % B)) * 3,
          a = f(i + 1, j),
          b = f(i - 1, j),
          c = f(i, j + 1),
          d = f(i, j - 1),
          p = [0, 1, 2].map((k) => tv[a + k] - tv[b + k]),
          q = [0, 1, 2].map((k) => tv[c + k] - tv[d + k]),
          o = (i * (B + 1) + j) * 3;
        let X = p[1] * q[2] - p[2] * q[1],
          Y = p[2] * q[0] - p[0] * q[2],
          Z = p[0] * q[1] - p[1] * q[0],
          L = Math.hypot(X, Y, Z);
        if (L < 1e-4 || i === A) {
          const q = A * (B + 1) * 3,
            r = (A - 6) * (B + 1) * 3;
          X = 0;
          Y = -(tv[q + 1] - tv[r + 1]);
          Z = -(tv[q + 2] - tv[r + 2]);
          L = Math.hypot(Y, Z) || 1;
        }
        tn[o] = -X / L;
        tn[o + 1] = -Y / L;
        tn[o + 2] = -Z / L;
      }
    gl.bindBuffer(gl.ARRAY_BUFFER, tg.v);
    gl.bufferData(gl.ARRAY_BUFFER, tv, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, tg.n);
    gl.bufferData(gl.ARRAY_BUFFER, tn, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, tg.c);
    gl.bufferData(gl.ARRAY_BUFFER, tc, gl.DYNAMIC_DRAW);
  };

  const mat = () => {
    const w = cv.clientWidth || 1,
      h = cv.clientHeight || 1,
      a = w / h,
      cy = Math.cos(st.yaw),
      sy = Math.sin(st.yaw),
      cx = Math.cos(st.pitch),
      sx = Math.sin(st.pitch),
      R = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy],
      f = 4.2,
      D = f * Math.max(39, 38.5 / a),
      nr = 60,
      fr = 400,
      o = [],
      p = [0, 0, 10];
    const A = (fr + nr) / (nr - fr),
      Bq = (2 * fr * nr) / (nr - fr);
    for (let c = 0; c < 3; c++) {
      o[c * 4] = (f / a) * R[c * 3];
      o[c * 4 + 1] = f * R[c * 3 + 1];
      o[c * 4 + 2] = A * R[c * 3 + 2];
      o[c * 4 + 3] = -R[c * 3 + 2];
    }
    const t = [-(R[6] * p[2]), -(R[7] * p[2]), -(R[8] * p[2]) - D + 10];
    o[12] = (f / a) * t[0];
    o[13] = f * t[1];
    o[14] = A * t[2] + Bq;
    o[15] = -t[2];
    return { M: zmat(o, G.s, w, h), R };
  };
  const proj = (x, y, z) => {
    const { M } = mat(),
      q = [0, 1, 3].map((i) => M[i] * x + M[4 + i] * y + M[8 + i] * z + M[12 + i]);
    return [((q[0] / q[2] + 1) / 2) * 100, ((1 - q[1] / q[2]) / 2) * 100];
  };

  const setState = (s) => !dead && onState(s);

  const init = async () => {
    if (load || dead) return;
    load = 1;
    setState('loading');
    try {
      gl = cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
      if (!gl) throw new Error('WebGL is not available');
      if (!data) {
        const res = await fetch('front.json');
        if (!res.ok) throw new Error(`front.json: HTTP ${res.status}`);
        data = await res.json();
      }
      if (dead || gl.isContextLost()) {
        load = 0;
        return;
      }
      const sh = (t, s) => {
        const o = gl.createShader(t);
        gl.shaderSource(o, s);
        gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
        return o;
      };
      pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
      'pnce'.split('').forEach((k, i) => gl.bindAttribLocation(pr, i, k));
      gl.linkProgram(pr);
      gl.useProgram(pr);
      for (const k of 'MRJSGKT') un[k] = gl.getUniformLocation(pr, k);
      const buf = (t, x) => {
        const b = gl.createBuffer();
        gl.bindBuffer(t, b);
        if (x) gl.bufferData(t, x, gl.STATIC_DRAW);
        return b;
      };
      parts = data.map((x) => ({ v: buf(gl.ARRAY_BUFFER, bin(x.v)), i: buf(gl.ELEMENT_ARRAY_BUFFER, bin(x.i)), n: x.n }));
      const I = [];
      for (let i = 0; i < A; i++)
        for (let j = 0; j < B; j++) {
          const a = i * (B + 1) + j,
            b = a + B + 1;
          I.push(a, b, a + 1, a + 1, b, b + 1);
        }
      tg = {
        v: buf(gl.ARRAY_BUFFER),
        n: buf(gl.ARRAY_BUFFER),
        c: buf(gl.ARRAY_BUFFER),
        i: buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I)),
        k: I.length,
      };
      gl.enable(gl.DEPTH_TEST);
      ready = 1;
      setState('ready');
      kick();
    } catch (e) {
      // load goes back to 0, so retry() or opening the front view again starts over
      load = 0;
      setState('error');
      console.warn(e);
    }
  };

  const frame = (t) => {
    raf = 0;
    if (!ready || !active || dead || !cv.isConnected) return;
    const dt = Math.min(50, t - last || 16);
    last = t;
    const k = reduced ? 1 : 1 - Math.exp(-dt / 150);
    let mv = 0;
    for (const [a, b] of [
      ['yaw', 'ty'],
      ['pitch', 'tp'],
    ]) {
      const d = st[b] - st[a];
      st[a] += d * k;
      if (Math.abs(d) > 0.002) mv = 1;
    }
    st.cur.forEach((v, i) => {
      const d = st.to[i] - v;
      st.cur[i] += d * k;
      if (Math.abs(d) > 0.02) mv = 1;
    });
    const r = Math.min(devicePixelRatio || 1, 3),
      w = Math.round(cv.clientWidth * r),
      h = Math.round(cv.clientHeight * r);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    const c = st.cur,
      { M, R } = mat();
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(un.M, false, M);
    gl.uniformMatrix3fv(un.R, false, R);
    gl.uniform4f(un.J, c[10], c[11], c[12], c[13]);
    gl.uniform4f(un.G, c[14], c[15], c[16], 0.9);
    tongue(c);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, tg.i);
    gl.uniform1f(un.S, 1);
    gl.uniform1f(un.K, 1);
    [
      [0, tg.v, 3],
      [1, tg.n, 3],
    ].forEach(([i, b, s]) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, s, gl.FLOAT, false, 0, 0);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, tg.c);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.disableVertexAttribArray(3);
    gl.vertexAttrib1f(3, 3);
    gl.drawElements(gl.TRIANGLES, tg.k, gl.UNSIGNED_SHORT, 0);
    gl.enableVertexAttribArray(3);
    gl.uniform1f(un.K, 1 / 256);
    for (const p of [parts[0], parts[2], parts[1]]) {
      const x = p === parts[1];
      gl.uniform1f(un.T, x ? c[18] : 1);
      if (x) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, p.v);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.i);
      gl.vertexAttribPointer(0, 3, gl.SHORT, false, 14, 0);
      gl.vertexAttribPointer(1, 3, gl.BYTE, true, 14, 6);
      gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 14, 9);
      gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, false, 14, 13);
      for (const s of [1, -1]) {
        gl.uniform1f(un.S, s);
        gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_SHORT, 0);
      }
      if (x) gl.disable(gl.BLEND);
    }
    onPin(...proj(c[14], c[15], c[16]));
    if (mv) kick();
  };

  // A lost context (driver reset, too many contexts) comes back by itself; the model is rebuilt from the cached data.
  cv.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      ready = 0;
      load = 0;
      cancelAnimationFrame(raf);
      raf = 0;
      setState('loading');
    },
    { signal },
  );
  cv.addEventListener('webglcontextrestored', () => active && init(), { signal });
  const ro = new ResizeObserver(() => kick());
  ro.observe(cv);

  return {
    canvas: cv,
    zoom: G,
    /** Draw only while the front view is chosen and on screen; the first activation loads the model. */
    setActive(on) {
      active = !!on && !dead;
      if (!active) {
        cancelAnimationFrame(raf);
        raf = 0;
        return;
      }
      init();
      kick();
    },
    retry: () => init(),
    /** Pose by index (0..16 the points, 17 the lips point with wau); now: jump without easing. */
    setPose(i, now) {
      st.to = [...P[i]];
      st.tp = P[i][17];
      if (now) {
        st.cur = [...st.to];
        st.pitch = st.tp;
      }
      kick();
    },
    /** Where the marker of the chosen point will be, in % of the canvas. */
    project: () => proj(st.to[14], st.to[15], st.to[16]),
    destroy() {
      if (dead) return;
      dead = true;
      active = false;
      cancelAnimationFrame(raf);
      ac.abort();
      ro.disconnect();
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      cv.remove();
    },
  };
};
