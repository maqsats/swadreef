/* Hand-over across a reload caused by a newly published version of the page.
   The host (claude.ai) reloads an open page when a new version goes live, which would wipe what the visitor typed.
   Values that live only in script memory are passed to the next load here. Outside the host this does nothing.
   Never register secrets (the cabinet code stays out). */

const readers = new Map(); // name -> () => plain JSON
let handed = {};

/** Registers a value to hand over. `read` returns plain JSON and is called when the page is about to reload. */
export const keep = (name, read) => readers.set(name, read);

/** What the previous load handed over under `name`, or undefined. */
export const handedOver = (name) => handed[name];

/** Starts the app once the handed-over values are known. */
export const boot = (start) => {
  const hot = globalThis.claude?.hot;
  const run = (data) => {
    handed = data !== null && typeof data === 'object' ? data : {};
    start();
  };
  try {
    hot?.snapshot?.(() => Object.fromEntries([...readers].map(([name, read]) => [name, read()])));
  } catch {
    /* the page works without it */
  }
  if (typeof hot?.ready === 'function') hot.ready(run);
  else run(hot?.data ?? {});
};
