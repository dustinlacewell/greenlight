/** The line of the card as it lies on the disk: one file for each program that waits, and `holder` for the one that draws. Only read, never locked. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pages } from '../../shared/folders.ts';
import { inOrder, readTicket, type Ticket } from '../model/line-order.ts';

/** A program that is there answers to its number. What a program left behind that has ended is nobody's. */
export const alive = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; } };

/** Who draws comes first, then those who wait, in the order of their turns. */
export function cardLine(root: string, now: number): Ticket[] {
  const folder = join(root, pages.line);
  const one = (key: string, path: string): Ticket[] => {
    try { const t = readTicket(key, readFileSync(join(folder, path), 'utf8')); return t && alive(t.pid) ? [t] : []; } catch { return []; }
  };
  let names: string[] = [];
  try { names = readdirSync(join(folder, 'tickets')).filter((n) => n.endsWith('.json')); } catch { /* nobody ever stood in it */ }
  const holder = one('', 'holder').filter((t) => t.since);
  return [...holder, ...inOrder(names.flatMap((n) => one(n, `tickets/${n}`)).filter((t) => t.key !== holder[0]?.key), now)];
}
