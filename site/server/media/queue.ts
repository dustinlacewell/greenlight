/** One job after another, the same job only once. */
export function queue() {
  let tail: Promise<unknown> = Promise.resolve();
  const waiting = new Map<string, Promise<boolean>>();
  return (key: string, job: () => Promise<boolean>): Promise<boolean> => {
    const have = waiting.get(key);
    if (have) return have;
    const next = tail.then(job).catch(() => false).finally(() => waiting.delete(key));
    tail = next;
    waiting.set(key, next);
    return next;
  };
}
