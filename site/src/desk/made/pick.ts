/** Which line of work stands open below. Pure. */
import type { MadeStrand, MadeWork } from '../../../server/model/made-types.ts';

export const strandsOf = (work: MadeWork): MadeStrand[] => work.lanes?.lanes ?? [];

/** Before anything is clicked: where their own words stand against it, else where anything does, else what has pictures. */
export function firstPick(work: MadeWork): string | undefined {
  const all = strandsOf(work);
  return (all.find((s) => s.step?.said.yours.length && s.step.after) ?? all.find((s) => s.step?.after)
    ?? all.find((s) => s.step) ?? all.find((s) => s.strip.length))?.id;
}
