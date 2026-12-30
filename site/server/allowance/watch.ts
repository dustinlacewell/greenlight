/** While the director or its makers work, the site that lasts asks every ten minutes, also when no page is open. */
const LOOK = 30_000;
const EVERY = 10 * 60_000 - LOOK;

interface Watching { works(): boolean; ask(fresh: number): Promise<unknown>; look?: number; every?: number }
/** Returns what ends it. */
export function keepAsking({ works, ask, look = LOOK, every = EVERY }: Watching): () => void {
  const watch = setInterval(() => { if (works()) ask(every).catch((e: Error) => console.error('the allowance:', e.message)); }, look);
  watch.unref();
  return () => clearInterval(watch);
}
