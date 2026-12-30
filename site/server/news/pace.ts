/** The pace as a maker hears it: a state, and one line when it changes. The rule is that of `greenlight pace` (docs/formats/pace.md). Pure. */
import { WEEK } from '../../shared/allowance.ts';
import type { KeptAllowance } from '../allowance/file.ts';
import { runsOut, timeOf } from '../allowance/words.ts';

export type Pace = 'under' | 'on' | 'over' | 'five';
/** `week` of greenlight.json */
export interface Week { starts: number; ends: number; from: number; aim: number }

const BAND = 5;
const UNSET: Week = { starts: NaN, ends: NaN, from: 0, aim: 96 };

/** The settings page as text. */
export function weekOf(settings: string): Week {
  try {
    const { week } = JSON.parse(settings.replace(/^\uFEFF/, '')) as { week?: Partial<Record<'starts' | 'ends', string> & Record<'from' | 'aim', number>> };
    const time = (stamp?: string) => (stamp ? Date.parse(stamp.replace(' ', 'T')) : NaN);
    return { starts: time(week?.starts), ends: time(week?.ends), from: week?.from ?? UNSET.from, aim: week?.aim ?? UNSET.aim };
  } catch { return UNSET; }
}

/** Where the week should stand now, in per cent. A week of the settings that is over gives way to the plan's own. */
export function wanted({ starts, ends, from, aim }: Week, resets: number, now: number): number {
  const set = Number.isFinite(starts) && Number.isFinite(ends) && now < ends;
  const [a, b, begins] = set ? [starts, ends, from] : [resets - WEEK, resets, 0];
  return begins + (aim - begins) * Math.min(1, Math.max(0, (now - a) / Math.max(1, b - a)));
}

export function paceState(known: KeptAllowance, week: Week): Pace {
  if (runsOut(known)) return 'five';
  const line = wanted(week, known.week.resets, known.at);
  return known.week.used > line + BAND ? 'over' : known.week.used < line - BAND ? 'under' : 'on';
}

export function paceWords(pace: Pace, { at, five }: KeptAllowance): string {
  if (pace === 'five') return `[The pace: the five hours run out${five ? ` and are reset at ${timeOf(five.resets, at)}` : ''}. Begin nothing new: finish the step you are at, post what you have, and sleep.]`;
  if (pace === 'over') return '[The pace: the week is used faster than planned. Begin nothing new, finish what runs.]';
  if (pace === 'under') return '[The pace: there is room in the week. Begin the next thing that is wanted anyway.]';
  return '[The pace: even again. Go on as usual.]';
}
