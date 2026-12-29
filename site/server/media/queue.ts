/** One job after another, or a few at once; the same job only once. */
export function queue(atOnce = 1) {
  let running = 0;
  const row: (() => void)[] = [];
  const waiting = new Map<string, Promise<boolean>>();
  const turn = (): Promise<void> => {
    if (running < atOnce) { running++; return Promise.resolve(); }
    return new Promise((go) => { row.push(go); });
  };
  const over = () => { const next = row.shift(); if (next) next(); else running--; };
  return (key: string, job: () => Promise<boolean>): Promise<boolean> => {
    const have = waiting.get(key);
    if (have) return have;
    const next = turn().then(job).catch(() => false).finally(() => { waiting.delete(key); over(); });
    waiting.set(key, next);
    return next;
  };
}
