/* What the visitor has chosen so far (programme, time slots, quiz answers). Lives for the browser tab only. */
const KEY = 'sw-v2';

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/* Storage can be missing, blocked or hold something else entirely: anything but a plain object counts as empty. */
let data = {};
try {
  const saved = JSON.parse(sessionStorage.getItem(KEY));
  if (isRecord(saved)) data = saved;
} catch {
  data = {};
}

const persist = () => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage unavailable: choices still live in memory until the tab closes */
  }
};

/**
 * Read a slice; `fallback` is used (and not stored) when nothing was saved yet,
 * or when what was saved has a different shape than the fallback (damaged storage).
 */
export const get = (name, fallback) => {
  const value = Object.hasOwn(data, name) ? data[name] : undefined;
  if (value === undefined || value === null) return fallback;
  if (isRecord(fallback) && !isRecord(value)) return fallback;
  return value;
};

/** Replace a slice. */
export const set = (name, value) => {
  data[name] = value;
  persist();
};

/** Merge fields into an object slice. */
export const patch = (name, fields, fallback = {}) => set(name, { ...get(name, fallback), ...fields });
