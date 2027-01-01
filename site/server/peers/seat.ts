/** One program at a time for a production, or two would answer to one key. Who holds the lock holds the line; when it ends, or falls, another site of this production takes its place. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { answerLine } from '../../../core/peers/line.ts';
import { keep, letGo, take } from '../../../core/store/lock.ts';
import type { Keeper } from './keeper.ts';

/** ms */
const BEAT = 5000;
/** The number of its process stands first in what it wrote. */
const isGone = (token: string): boolean => {
  const pid = Number(token.split(' ')[0]);
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return false; } catch (e) { return (e as NodeJS.ErrnoException).code === 'ESRCH'; }
};

export function seatOf({ line, folder, keeper }: { line: string; folder: string; keeper: () => Keeper }) {
  const lock = join(folder, 'seat.lock');
  let held: { token: string; keeper: Keeper; line?: { close(): void } } | undefined;
  let beat: ReturnType<typeof setInterval> | undefined;
  let busy = false;

  function leave(): void {
    held?.line?.close();
    held?.keeper.end();
    if (held) letGo(lock, held.token);
    held = undefined;
  }
  async function sit(): Promise<void> {
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    const token = take(lock, Date.now, isGone) ?? take(lock, Date.now, isGone); // the first may only have cleared a dead one away
    if (!token) return;
    const mine = held = { token, keeper: keeper() } as NonNullable<typeof held>;
    try {
      const open = await answerLine(line, mine.keeper.answer);
      if (held === mine) mine.line = open; else open.close();
    } catch { if (held === mine) leave(); }
  }
  async function step(): Promise<void> {
    if (held && !keep(lock, held.token)) leave(); // this computer slept, and another one sat down
    if (busy) return;
    busy = true;
    try {
      if (!held) await sit();
      await held?.keeper.tick();
    } catch (e) { console.error('the peers:', (e as Error).message); } finally { busy = false; }
  }
  return {
    step, holds: (): boolean => !!held?.line,
    begin(): void { void step(); beat ??= setInterval(() => void step(), BEAT); },
    /** At once: the program may end after this. */
    end(): void { clearInterval(beat); beat = undefined; leave(); },
  };
}
