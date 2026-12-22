/*
 * The way to the server. In the demo build (DEMO is set by build.mjs) the same requests are answered in the browser
 * by the same core; see demo/transport.js.
 */
export class ApiError extends Error {
  constructor(status, body) {
    super(body.error);
    this.status = status;
    this.code = body.error;
    this.extra = body;
  }
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/* An answer can get lost on its way. A change is asked for again with the same key, and the server gives the first
   answer instead of doing it twice. The key lives until an answer comes, so pressing the button again is safe as well. */
const keys = new Map();
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

const overHttp = {
  send: async (method, path, { body, bytes, keepalive = false }) => {
    const press = method === 'GET' || bytes ? null : `${method} ${path} ${JSON.stringify(body)}`;
    if (press && !keys.has(press)) keys.set(press, newKey());
    const ask = () =>
      fetch('api' + path, {
        method,
        keepalive,
        headers: {
          'x-academy': '1',
          ...(press ? { 'x-once': keys.get(press) } : {}),
          ...(bytes ? { 'content-type': 'application/octet-stream' } : body ? { 'content-type': 'application/json' } : {}),
        },
        body: bytes ?? (body ? JSON.stringify(body) : undefined),
      });
    let res;
    try {
      /* one more try by itself: a phone changing from Wi-Fi to the mobile network loses exactly one request */
      res = await ask().catch((err) => (bytes || navigator.onLine === false ? Promise.reject(err) : wait(700).then(ask)));
    } catch {
      throw new ApiError(0, { error: 'network' });
    }
    if (press) keys.delete(press);
    if (path.startsWith('/files/') && res.ok) return { status: 200, blob: await res.blob() };
    return { status: res.status, json: await res.json().catch(() => ({ error: 'server' })) };
  },
};

/** The demo's own functions, or null in the real app, where nothing of the demo is even bundled. */
export const demo = () => (DEMO ? import('../demo/transport.js') : null);

/* The demo starts its database before the first request; if that fails, the next request tries again */
let ready = null;
const transport = () =>
  (ready ??= DEMO
    ? demo()
        .then((d) => d.connect())
        .catch((err) => {
          ready = null;
          console.error(err);
          throw new ApiError(0, { error: globalThis.WebAssembly ? 'network' : 'old_browser' });
        })
    : Promise.resolve(overHttp));

const send = async (method, path, options) => {
  const out = await (await transport()).send(method, path, options);
  if (out.status !== 200) throw new ApiError(out.status, out.json);
  return out;
};
/** A request that answers with data. Throws ApiError with a code from core/lib.js, or 'network'. */
export const api = async (method, path, body, { keepalive } = {}) => (await send(method, path, { body, keepalive })).json;
export const upload = async (blob, name) => (await send('POST', '/files?name=' + encodeURIComponent(name), { bytes: blob })).json;

/** Address of an uploaded file for <audio>, <img> or a new tab. Kept, so a recording is downloaded once. */
const urls = new Map();
export const fileUrl = (id) => {
  if (!urls.has(id))
    urls.set(
      id,
      send('GET', '/files/' + id, {}).then(
        ({ blob }) => URL.createObjectURL(blob),
        (err) => {
          urls.delete(id);
          throw err;
        },
      ),
    );
  return urls.get(id);
};
/** After signing out nothing of the last person stays in memory. */
export const forgetFiles = () => {
  for (const url of urls.values())
    url.then(
      (u) => URL.revokeObjectURL(u),
      () => {},
    );
  urls.clear();
};
