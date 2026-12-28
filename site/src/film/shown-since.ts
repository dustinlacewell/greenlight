/** What was shown to the patron after they said something. Pure. */
import type { Entry } from '../../shared/types.ts';

/**
 * What came of their words: the newest thing shown to them about the same thing since. Words that have a day and no
 * hour count only showings of a later day, so that nothing from before them is claimed.
 */
export function shownSince(mine: Entry, entries: Entry[], about: Set<string>): Entry | undefined {
  const from = mine.when.length > 10 ? mine.ts : new Date(mine.ts).setHours(24, 0, 0, 0);
  return entries.filter((e) => e.kind === 'shown' && e.ts > from && e.links.some((l) => about.has(l))).sort((a, b) => b.ts - a.ts)[0];
}
