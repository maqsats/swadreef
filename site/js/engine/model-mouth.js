/* WebGL side model of the mouth and throat (geometry in mouth.json, textures img/anat.webp and img/tongue.webp). */
import { gest, zmat } from './gestures.js';

const VS = `attribute vec3 p;attribute vec3 n;attribute vec4 c;uniform mat4 M;uniform mat3 R;uniform vec4 T;uniform vec4 L;uniform vec3 G;varying vec3 N;varying vec3 C;varying vec3 Q;varying vec3 U;
void main(){vec3 q=p/16.;float w=floor(c.a*255.+.5);float f=floor(w/8.);w-=f*8.;U=vec3(q.x+600.,720.-q.y,f);if(w==1.){float k=smoothstep(-10.,160.,q.y)*exp(-pow(abs(q.x-T.z)/T.w,2.6));q.xy+=T.xy*k;}if(w==2.)q.xy+=L.xy;if(w==3.)q.xy+=L.zw;Q=q;N=R*n;C=c.rgb;gl_Position=M*vec4(q,1.);}`;
const FS = `precision highp float;varying vec3 N;varying vec3 C;varying vec3 Q;varying vec3 U;uniform vec3 G;uniform sampler2D A;uniform sampler2D B;
void main(){vec3 m=normalize(N);vec3 l=normalize(vec3(-.42,.62,.72));float d=max(dot(m,l),0.);vec3 c=C;float wet=.0;
if(U.z>1.5){c*=texture2D(B,vec2((U.x-320.)/620.,(U.y-430.)/480.)).rgb;wet=1.;}else if(U.z>.5){c*=texture2D(A,vec2(U.x/1200.,(U.y-80.)/1300.)).rgb;wet=.55;}
c=c*c*(.66+.50*d);float s=pow(max(dot(reflect(-l,m),vec3(0.,0.,1.)),0.),22.);c+=vec3(1.,.95,.92)*(.10*wet)*s;c*=1.-.28*pow(1.-max(m.z,0.),2.);
float g=G.z*exp(-pow(distance(Q.xy,G.xy)/40.,2.));c=mix(c,vec3(.30,.55,.95),g*.5);
float a=smoothstep(98.,190.,U.y)*(1.-smoothstep(1230.,1362.,U.y))*smoothstep(12.,80.,U.x);vec3 o=sqrt(clamp(c,0.,1.));gl_FragColor=vec4(o*a,a);}`;

const bin = (x) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0)).buffer;

const loadImage = (src) =>
  new Promise((ok, no) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => no(new Error(`${src}: not loaded`));
    im.src = src;
  });

/**
 * The side model. Nothing is fetched or drawn until setActive(true).
 * onState('loading' | 'ready' | 'error'), onPin(x%, y%) where the marker of the point is on the canvas, onZoom() after a zoom change.
 */
export const createMouthModel = ({ onState = () => {}, onPin = () => {}, onZoom = () => {}, reduced = false } = {}) => {
  let gl,
    pr,
    n = 0,
    un = {},
    ready = 0,
    load = 0,
    raf = 0,
    last = 0,
    active = false,
    dead = false,
    data = null,
    images = null;
  const st = {
    yaw: -0.42,
    pitch: 0.1,
    ty: -0.42,
    tp: 0.1,
    auto: 1,
    cur: { tx: 0, ty: 0, tc: 600, tw: 100, lx: 0, ly: 0, ux: 0, uy: 0, gx: 600, gy: 405, gz: -30, g: 0 },
    to: null,
  };
  st.to = { ...st.cur };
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
    down: () => {
      st.auto = 0;
      st.ty = st.yaw;
    },
    drag: (dx, dy) => {
      st.ty = Math.max(-1.05, Math.min(1.05, st.ty + dx * 0.009));
      st.tp = Math.max(-0.5, Math.min(0.6, st.tp + dy * 0.006));
      kick();
    },
  });

  const mat = () => {
    const w = cv.width,
      h = cv.height,
      a = w / h,
      cy = Math.cos(st.yaw),
      sy = Math.sin(st.yaw),
      cx = Math.cos(st.pitch),
      sx = Math.sin(st.pitch);
    const R = [cy, 0, -sy, 0, 1, 0, sy, 0, cy],
      X = [1, 0, 0, 0, cx, sx, 0, -sx, cx],
      m = (a, b) => {
        const o = [];
        for (let c = 0; c < 3; c++)
          for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
        return o;
      },
      K = m(X, R);
    const f = 4.2,
      D = f * Math.max(640, 650 / a),
      nr = 800,
      fr = 6000,
      A = (fr + nr) / (nr - fr),
      B = (2 * fr * nr) / (nr - fr),
      o = [];
    for (let c = 0; c < 3; c++) {
      o[c * 4] = (f / a) * K[c * 3];
      o[c * 4 + 1] = f * K[c * 3 + 1];
      o[c * 4 + 2] = A * K[c * 3 + 2];
      o[c * 4 + 3] = -K[c * 3 + 2];
    }
    o[12] = 0;
    o[13] = 0;
    o[14] = A * -D + B;
    o[15] = D;
    return { M: zmat(o, G.s, cv.clientWidth || 1, cv.clientHeight || 1), R: K };
  };
  const proj = (x, y, z) => {
    const { M } = mat(),
      q = [0, 1, 2, 3].map((i) => M[i] * x + M[4 + i] * y + M[8 + i] * z + M[12 + i]);
    return [((q[0] / q[3] + 1) / 2) * 100, ((1 - q[1] / q[3]) / 2) * 100];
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
        const res = await fetch('mouth.json');
        if (!res.ok) throw new Error(`mouth.json: HTTP ${res.status}`);
        data = await res.json();
      }
      images ||= await Promise.all([loadImage('img/anat.webp'), loadImage('img/tongue.webp')]);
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
      gl.linkProgram(pr);
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, bin(data.v), gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, bin(data.i), gl.STATIC_DRAW);
      n = data.n;
      images.forEach((im, k) => {
        gl.activeTexture(gl.TEXTURE0 + k);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        for (const [p, v] of [
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
        ])
          gl.texParameteri(gl.TEXTURE_2D, p, v);
        gl.generateMipmap(gl.TEXTURE_2D);
        const x = gl.getExtension('EXT_texture_filter_anisotropic');
        if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 8);
        gl.uniform1i(gl.getUniformLocation(pr, 'AB'[k]), k);
      });
      const at = (k, s, t, nm, o) => {
        const i = gl.getAttribLocation(pr, k);
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, s, t, nm, 14, o);
      };
      at('p', 3, gl.SHORT, false, 0);
      at('n', 3, gl.BYTE, true, 6);
      at('c', 4, gl.UNSIGNED_BYTE, true, 10);
      for (const k of 'MRTLG') un[k] = gl.getUniformLocation(pr, k);
      gl.enable(gl.DEPTH_TEST);
      ready = 1;
      setState('ready');
      kick();
    } catch (e) {
      // load goes back to 0, so retry() or showing the model again starts over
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
    const k = 1 - Math.exp(-dt / 170);
    let mv = 0;
    if (st.auto && !reduced) {
      st.ty = -0.42 + 0.26 * Math.sin(t / 2600);
      mv = 1;
    }
    for (const [a, b] of [
      ['yaw', 'ty'],
      ['pitch', 'tp'],
    ]) {
      const d = st[b] - st[a];
      st[a] += reduced ? d : d * k;
      if (Math.abs(d) > 0.002) mv = 1;
    }
    for (const q in st.cur) {
      const d = st.to[q] - st.cur[q];
      st.cur[q] += reduced ? d : d * k;
      if (Math.abs(d) > 0.05) mv = 1;
    }
    const r = Math.min(devicePixelRatio || 1, 3),
      w = Math.round(cv.clientWidth * r),
      h = Math.round(cv.clientHeight * r);
    if (!w || !h) return;
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { M, R } = mat(),
      c = st.cur;
    gl.uniformMatrix4fv(un.M, false, M);
    gl.uniformMatrix3fv(un.R, false, R);
    gl.uniform4f(un.T, c.tx, -c.ty, c.tc - 600, c.tw);
    gl.uniform4f(un.L, c.lx, -c.ly, c.ux, -c.uy);
    gl.uniform3f(un.G, c.gx - 600, 720 - c.gy, c.g);
    gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0);
    onPin(...proj(c.gx - 600, 720 - c.gy, c.gz));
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
    /** Draw only while the side view is chosen and on screen; the first activation loads the model. */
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
    /** Pose of one articulation point (makhrajPoints()[i].pose); now: jump without easing. */
    setPose(o, now) {
      Object.assign(st.to, { tx: 0, ty: 0, lx: 0, ly: 6, ux: 0, uy: 0, gz: 20, g: 0.9 }, o);
      if (now) Object.assign(st.cur, st.to);
      kick();
    },
    /** Where the marker of the chosen point will be, in % of the canvas. */
    project: () => proj(st.to.gx - 600, 720 - st.to.gy, st.to.gz),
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
