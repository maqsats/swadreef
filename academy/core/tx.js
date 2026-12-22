/** Runs a function as one transaction. Called inside another one it simply joins it. Shared by both databases. */
export const transactions = (exec) => {
  let open = false;
  return (fn) => {
    if (open) return fn();
    exec('BEGIN IMMEDIATE');
    open = true;
    try {
      const out = fn();
      exec('COMMIT');
      return out;
    } catch (err) {
      exec('ROLLBACK');
      throw err;
    } finally {
      open = false;
    }
  };
};
