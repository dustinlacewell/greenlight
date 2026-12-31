/** The pace as the director and its makers hear it: a state, and one line that goes with something else. The rule is that of `greenlight pace` (docs/formats/pace.md). Pure. */
import type { Heard } from '../../../core/formats/allowance.ts';
import { readSettings, withDefaults } from '../../../core/formats/settings.ts';
import { runsOut, standingAt, tooFast, wanted, weekAt, type Standing, type Week } from '../../../core/rules/pace.ts';
import { fiveUsed, timeOf, weekUsed } from '../allowance/words.ts';

/** `fast`: the five hours are used faster than they pass; `five`: they are nearly used up */
export type Pace = Standing | 'fast' | 'five';
/** Too much is used: said again and again while it lasts, to everybody. */
export const isHot = (pace: Pace): boolean => pace === 'five' || pace === 'fast' || pace === 'over';

/** `week` of the settings page, given as text. A refused one names no week. */
export function weekOf(settings: string, now: Date): Week {
  const read = readSettings(settings);
  return weekAt(withDefaults('refused' in read ? {} : read.settings).week, now);
}

export const paceState = (known: Heard, week: Week): Pace =>
  (runsOut(known) ? 'five' : tooFast(known) ? 'fast' : standingAt(known.week.used, wanted(week, known.at, known.week.resets)!));

const SPARE = 'Begin nothing new and no helper, finish what runs in few steps, and read only the lines you need.';
/** What goes with the words to the director. Nothing where the pace holds. */
export const paceForDirector = (pace: Pace, known: Heard): string | undefined =>
  (isHot(pace) ? `[The site, not the patron: over the pace. ${pace === 'over' ? weekUsed(known) : fiveUsed(known)} Begin no new maker unless they ask for it, take few steps, read only the lines you need.]` : undefined);

export function paceWords(pace: Pace, known: Heard): string {
  const { at, five } = known;
  if (pace === 'five') return `[The pace: the five hours run out${five ? ` and are reset at ${timeOf(five.resets, at)}` : ''}. Begin nothing new: finish the step you are at, post what you have, and sleep.]`;
  if (pace === 'fast') return `[The pace: over. ${fiveUsed(known)} ${SPARE}]`;
  if (pace === 'over') return `[The pace: over, the week is used faster than planned. ${weekUsed(known)} ${SPARE}]`;
  if (pace === 'under') return '[The pace: there is room in the week. Begin the next thing that is wanted anyway.]';
  return '[The pace: even again. Go on as usual.]';
}
