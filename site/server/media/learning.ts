/**
 * A fact that takes a reading of the file itself: read beside the work, a few at once; `learnt` is called as the facts
 * come in. A file is read again only when it has changed.
 */
import { join } from 'node:path';

export interface FileFacts { path: string; mtime: number; size: number }

const AT_ONCE = 4;

export function learning<T>(root: string, learnt: () => void, measure: (full: string, size: number) => Promise<T | undefined>) {
  const known = new Map<string, { stamp: string; fact?: T }>();
  const row: (() => Promise<void>)[] = [];
  let running = 0;
  async function work(): Promise<void> {
    running++;
    for (let job = row.shift(); job; job = row.shift()) await job();
    running--;
  }
  return ({ path, mtime, size }: FileFacts): T | undefined => {
    const stamp = `${mtime}|${size}`;
    const have = known.get(path);
    if (have?.stamp === stamp) return have.fact;
    // While a changed file is read again, what was known of it stands.
    const fresh: { stamp: string; fact?: T } = { stamp, fact: have?.fact };
    known.set(path, fresh);
    row.push(async () => {
      const fact = await measure(join(root, path), size).catch(() => undefined);
      if (fact === fresh.fact) return;
      fresh.fact = fact;
      learnt();
    });
    if (running < AT_ONCE) void work();
    return fresh.fact;
  };
}
