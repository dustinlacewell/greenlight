/** What is made from a film once, when it is first asked for, and kept in the site's cache under the name of the file as it stands now. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { queue } from './queue.ts';
import { cacheRoot } from './cache-root.ts';
import { HALF } from './half.ts';

/** `tag`: what is made of it, with its ending. `make` writes to the place it is given, and says whether it could. */
export function keeper(root: string, atOnce: number) {
  const line = queue(atOnce);
  const dir = cacheRoot(root);
  return async (full: string, tag: string, ending: string, make: (half: string) => Promise<boolean>): Promise<string | undefined> => {
    const s = statSync(full);
    const name = createHash('sha1').update(`${full}|${s.mtimeMs}|${s.size}|${tag}`).digest('hex').slice(0, 20);
    const out = join(dir, `${name}.${ending}`);
    if (existsSync(out)) return out;
    const made = await line(out, async () => {
      mkdirSync(dir, { recursive: true });
      const half = join(dir, `${name}.${HALF}.${ending}`);
      const good = await make(half) && existsSync(half);
      if (good) renameSync(half, out);
      else rmSync(half, { force: true });
      return good;
    });
    return made ? out : undefined;
  };
}
