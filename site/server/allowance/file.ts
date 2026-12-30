/** The last known allowance on this disk (docs/formats/allowance.md): the command line and the director's program read it there. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readHeard, type Heard } from '../../../core/formats/allowance.ts';
import type { Allowance, Used } from '../../../core/rules/pace.ts';
import { DIR } from '../../shared/folders.ts';
import { writeWhole } from '../../../core/store/whole.ts';

const fileOf = (root: string): string => join(root, DIR.cache, 'greenlight', 'allowance.json');

export function keepAllowance(root: string, { five, used, resets }: Allowance, at = Date.now()): void {
  writeWhole(fileOf(root), `${JSON.stringify({ at, week: { used, resets }, ...(five ? { five } : {}) } satisfies Heard)}\n`);
}

const isUsed = (v: unknown): v is Used => !!v && Number.isFinite((v as Used).used) && Number.isFinite((v as Used).resets);
/** From here on a window counts as used up: the numbers come some minutes late. */
const FULL = 95;
/** When everything that is used up is reset, by the last numbers known, however old they are. Nothing where none is used up. */
export function fullUntil(root: string, now = Date.now()): number | undefined {
  try {
    const { week, five } = JSON.parse(readFileSync(fileOf(root), 'utf8')) as Heard;
    const full = [week, five].filter((u): u is Used => isUsed(u) && u.used >= FULL && u.resets > now);
    return full.length ? Math.max(...full.map((u) => u.resets)) : undefined;
  } catch { return undefined; }
}
/** Without what has been reset since. Nothing where it is old, or was never asked for. */
export function keptAllowance(root: string, now = Date.now()): Heard | undefined {
  try { return readHeard(readFileSync(fileOf(root), 'utf8'), now); } catch { return undefined; }
}
