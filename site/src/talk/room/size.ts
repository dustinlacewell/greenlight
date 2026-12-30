/** How full the talk with the director is, and where it may be made shorter by itself. Pure. */
import { LEAST_WINDOW, type Size } from '../../../shared/director.ts';
import { tipOf } from '../../console/tip/tip.ts';
import type { Gauge } from '../../allowance/gauges.ts';

/** "840", "76k", "1M", "1.2M" */
export function tokens(n: number): string {
  if (n < 1000) return String(Math.round(n));
  if (n < 999_500) return `${Math.round(n / 1000)}k`;
  return `${Math.round(n / 100_000) / 10}M`;
}

export function ofTalk(size?: Size): Gauge {
  if (!size) return { name: 'Chat', tip: tipOf('Context', 'Not known yet') };
  const { used, window, most, compacting } = size;
  const limit = window ?? most;
  return {
    name: 'Chat', ...(limit ? { used: Math.min(100, used / limit * 100) } : {}),
    tip: tipOf('Context', ['Used', `${tokens(used)} tokens`], window ? ['Auto-compact at', tokens(window)] : undefined, most ? ['Model limit', tokens(most)] : undefined, compacting ? 'Compacting…' : undefined),
  };
}

/** Where the talk may be made shorter by itself; the last is as large as it goes. */
const SIZES = [100_000, 150_000, 200_000, 300_000, 500_000];
/** As long as nobody knows what the model holds. */
const MOST = 1_000_000;
export const windows = (most = MOST): number[] => [...SIZES.filter((s) => s >= LEAST_WINDOW && s < most), most];
/** The key that is down: one of them, or none where they left it to the program. */
export const chosenWindow = (all: number[], chosen?: number): number | undefined => (chosen === undefined ? undefined : all.find((s) => Math.abs(s - chosen) < 1000) ?? (chosen > all.at(-1)! ? all.at(-1) : undefined));

/** It begins so much before the size that is chosen, to have room for the work itself; a little more or less is the same. */
const [BEFORE, ABOUT] = [33_000, 12_000];
/** Where it begins now, and that a size just chosen waits. */
export function beginsWords({ window, most = MOST }: Size, chosen?: number): string {
  if (!window) return '';
  const waits = chosen !== undefined && Math.abs(Math.min(chosen, most) - BEFORE - window) > ABOUT;
  return waits ? `Still ${tokens(window)}. The new size applies after this turn.` : `Starts at about ${tokens(window)}`;
}
