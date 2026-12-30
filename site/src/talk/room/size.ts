/** How full the talk with the director is, and where it may be made shorter by itself. Pure. */
import { LEAST_WINDOW, type Size } from '../../../shared/director.ts';
import type { Gauge } from '../../allowance/gauges.ts';

/** "840", "76k", "1M", "1.2M" */
export function tokens(n: number): string {
  if (n < 1000) return String(Math.round(n));
  if (n < 999_500) return `${Math.round(n / 1000)}k`;
  return `${Math.round(n / 100_000) / 10}M`;
}
/** From here on it is soon made shorter. */
const SOON = .85;
/** Behind the mark the meter goes on a little: a model may hold five times as much, and then nothing could be seen in it. */
const BEYOND = 1.25;

export function ofTalk({ used, window, most, compacting }: Size): Gauge {
  const end = window ? Math.min(window * BEYOND, most ?? Infinity) : most;
  const limit = window ?? most;
  const by = window ? ` It is made shorter by itself at ${tokens(window)}.` : '';
  return {
    name: 'Chat', value: tokens(used), used: end ? used / end * 100 : 0, warns: !compacting && !!limit && used >= limit * SOON,
    ...(window && end ? { mark: window / end * 100 } : {}),
    title: `The talk holds ${tokens(used)} tokens.${by}`,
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
  return waits ? `Still at ${tokens(window)}. The new size holds when nothing is in hand.` : `It begins a little before, at ${tokens(window)}.`;
}
