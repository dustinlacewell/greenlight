/** The pace as a maker hears it: a state, and one line when it changes. The rule is that of `greenlight pace` (docs/formats/pace.md). Pure. */
import type { Heard } from '../../../core/formats/allowance.ts';
import { readSettings, withDefaults } from '../../../core/formats/settings.ts';
import { runsOut, standingAt, wanted, weekAt, type Standing, type Week } from '../../../core/rules/pace.ts';
import { timeOf } from '../allowance/words.ts';

export type Pace = Standing | 'five';

/** `week` of the settings page, given as text. A refused one names no week. */
export function weekOf(settings: string, now: Date): Week {
  const read = readSettings(settings);
  return weekAt(withDefaults('refused' in read ? {} : read.settings).week, now);
}

export const paceState = (known: Heard, week: Week): Pace =>
  (runsOut(known) ? 'five' : standingAt(known.week.used, wanted(week, known.at, known.week.resets)!));

export function paceWords(pace: Pace, { at, five }: Heard): string {
  if (pace === 'five') return `[The pace: the five hours run out${five ? ` and are reset at ${timeOf(five.resets, at)}` : ''}. Begin nothing new: finish the step you are at, post what you have, and sleep.]`;
  if (pace === 'over') return '[The pace: the week is used faster than planned. Begin nothing new, finish what runs.]';
  if (pace === 'under') return '[The pace: there is room in the week. Begin the next thing that is wanted anyway.]';
  return '[The pace: even again. Go on as usual.]';
}
