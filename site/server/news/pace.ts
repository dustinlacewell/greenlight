/** The pace as a maker hears it: a state, and one line when it changes. The rule is that of `greenlight pace` (docs/formats/pace.md). Pure. */
import type { Heard } from '../../../core/formats/allowance.ts';
import { runsOut, standingAt, wanted, type Standing, type Week } from '../../../core/rules/pace.ts';
import { timeOf } from '../allowance/words.ts';

export type Pace = Standing | 'five';

const UNSET: Week = { from: 0, aim: 96 };

/** `week` of greenlight.json. The settings page as text. */
export function weekOf(settings: string): Week {
  try {
    const { week } = JSON.parse(settings.replace(/^\uFEFF/, '')) as { week?: Partial<Record<'starts' | 'ends', string> & Record<'from' | 'aim', number>> };
    const time = (stamp?: string) => (stamp ? new Date(stamp.replace(' ', 'T')) : undefined);
    return { starts: time(week?.starts), ends: time(week?.ends), from: week?.from ?? UNSET.from, aim: week?.aim ?? UNSET.aim };
  } catch { return UNSET; }
}

export const paceState = (known: Heard, week: Week): Pace =>
  (runsOut(known) ? 'five' : standingAt(known.week.used, wanted(week, known.at, known.week.resets)!));

export function paceWords(pace: Pace, { at, five }: Heard): string {
  if (pace === 'five') return `[The pace: the five hours run out${five ? ` and are reset at ${timeOf(five.resets, at)}` : ''}. Begin nothing new: finish the step you are at, post what you have, and sleep.]`;
  if (pace === 'over') return '[The pace: the week is used faster than planned. Begin nothing new, finish what runs.]';
  if (pace === 'under') return '[The pace: there is room in the week. Begin the next thing that is wanted anyway.]';
  return '[The pace: even again. Go on as usual.]';
}
