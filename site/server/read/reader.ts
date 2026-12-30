/** The pages of a production as they lie on the disk. What is not there is empty; what could not be opened is told in `unread`. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

export function reader(root: string) {
  const unread: string[] = [];
  const text = (rel: string): string => {
    try { return readFileSync(join(root, rel), 'utf8'); } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') unread.push(`${rel} could not be opened`);
      return '';
    }
  };
  const list = (rel: string): string[] => {
    try { return readdirSync(join(root, rel)).sort(); } catch { return []; }
  };
  const mtime = (rel: string): number => {
    try { return Math.round(statSync(join(root, rel)).mtimeMs); } catch { return 0; }
  };
  const size = (rel: string): number | undefined => {
    try { return statSync(join(root, rel)).size; } catch { return undefined; }
  };
  return { text, list, mtime, size, unread };
}
export type Reader = ReturnType<typeof reader>;
