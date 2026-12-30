/** Once in each five hours, when the plan runs out before they are reset, the director is told: it plans the rest of them itself. */
import { readFileSync } from 'node:fs';
import { keptAllowance } from '../../allowance/file.ts';
import type { Heard } from '../../../../core/formats/allowance.ts';
import { runsOut } from '../../../../core/rules/pace.ts';
import { runsOutWords } from '../../allowance/words.ts';
import { ownFile } from '../../base/own-file.ts';
import { DIR } from '../../../shared/folders.ts';
import type { Box } from './box.ts';
import { step, type Inbox, type Source } from './inbox.ts';
import { movedFive } from './mover.ts';
import { QUIET } from '../../base/quiet.ts';

/** The time of the reset is told a little differently from one answer to the next. */
const SAME = 3600_000;

/** `told`: the resets of the five hours it was told of. Pure. */
export const isDue = (now: Heard, told: number[]): boolean => runsOut(now) && !told.some((t) => Math.abs(now.five!.resets - t) < SAME);

const resetOf = (id: string): number[] => (id.startsWith('five:') ? [Number(id.slice(5))] : []);
export const toldResets = (inbox: Inbox): number[] => [...Object.keys(inbox.done), ...inbox.items.map((i) => i.id), ...inbox.failed.map((f) => f.id)].flatMap(resetOf);

export const fiveWakes: Source<{ known: Heard | undefined; told: number[] }> = ({ known, told }, now) =>
  (known?.five && isDue(known, told) ? [{ id: `five:${known.five.resets}`, from: 'five', words: runsOutWords(known.five, known.at, QUIET), at: now }] : []);

/** Five hours that are over long ago can't run out again. */
export const goneFives = (inbox: Inbox, now: number): string[] =>
  [...Object.keys(inbox.done), ...inbox.failed.map((f) => f.id)].filter((id) => resetOf(id).some((t) => t < now - SAME));

/** `five.json`, from before the inbox. */
function toldBefore(root: string): number | undefined {
  try { const { resets } = JSON.parse(readFileSync(ownFile(root, DIR.cache, 'five.json'), 'utf8')) as { resets?: unknown }; return typeof resets === 'number' ? resets : undefined; } catch { return undefined; }
}

export async function fiveTurn(root: string, box: Box, now: number): Promise<void> {
  const old = toldBefore(root);
  const known = keptAllowance(root, now);
  await box.change((inbox) => {
    const moved = movedFive(inbox, old === undefined || old < now - SAME ? undefined : old, now);
    const came = step(moved, { is: 'came', wakes: fiveWakes({ known, told: toldResets(moved) }, now) });
    return step(came, { is: 'forgot', ids: goneFives(came, now) });
  });
}
