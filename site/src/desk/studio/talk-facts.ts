/** What is said of a talk in a line. Pure: the time is given. */
import type { StudioTalk } from '../../../shared/types.ts';

export function facts(t: Pick<StudioTalk, 'isCritic' | 'rivals' | 'critics'>): string {
  if (t.isCritic) return 'A critic';
  const rivals = t.rivals === 0 ? 'No rival' : t.rivals === 1 ? '1 rival' : `${t.rivals} rivals`;
  const critics = t.critics.length === 0 ? 'no critic' : t.critics.length === 1 ? '1 critic saw it' : `${t.critics.length} critics saw it`;
  return `${rivals} · ${critics}`;
}

export const stamp = (s: string): number => Date.parse(s.replace(' ', 'T'));

/** With nothing handed back: a talk heard from in the last two hours is still going on. */
export function unanswered(t: Pick<StudioTalk, 'handedBack' | 'last'>, now: number): string {
  if (t.handedBack) return 'Handed back files, with no word on them.';
  return now - stamp(t.last) < 2 * 3_600_000 ? 'Still at work' : 'Ended without an answer';
}
