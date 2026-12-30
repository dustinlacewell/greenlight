/** What the director reads of the things that are handed over together. Pure. */
import type { Item } from './inbox.ts';

/** What the director writes when a thing brought nothing for the patron. It is not shown. */
export const QUIET = '[quiet]';

const PAGES = `[The site: the patron did this on the pages of the film. They see that it was kept, so write to them only if there is something to say; else write only ${QUIET}, which is not shown.]`;
const before = (why: string) => `[You may have had this before: that turn broke off (${why.replace(/\.$/, '')}). See first what of it is done.]`;

/** What they did on the pages stands together under one head; what may have come before stands by itself. */
export function wordsOf(items: Item[]): string {
  const pages = (again: boolean) => items.filter((i) => i.from === 'page' && !!i.why === again);
  const together = (group: Item[]) => `${group[0].why ? `${before(group[0].why)}\n` : ''}${PAGES}\n\n${group.map((i) => i.words).join('\n')}`;
  const said = new Set<boolean>();
  return items.flatMap((i) => {
    if (i.from !== 'page') return [i.why ? `${before(i.why)}\n${i.words}` : i.words];
    const again = !!i.why;
    if (said.has(again)) return [];
    said.add(again);
    return [together(pages(again))];
  }).join('\n\n');
}
