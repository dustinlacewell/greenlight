/** The look-backs on the disk, with the pages they changed and the talks that wrote them. Nothing is written. */
import { begun as begunLines } from '../../../core/formats/begun.ts';
import { DIR, pages } from '../../shared/folders.ts';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Changed, LearnedBy } from '../../shared/history.ts';
import { learnedOn, shotOf, writers, type Back } from '../model/history/learned.ts';
import type { HistoryFacts } from '../model/history/rows.ts';
import { plainName } from '../model/studio-words.ts';
import { readLookBack, type LookBack } from './lookback.ts';
import { list, mtime, read, servable } from './studio-disk.ts';
import { front, heading } from './studio-parse.ts';
import { pageText } from './talk-page.ts';

/** The page that is meant, by its path from the root: some name it from the studio, from the departments or from their own. */
function lies(root: string, named: string, own: string | undefined): string | undefined {
  if (named.split('/').includes('..')) return;
  return [DIR.departments.slice(0, Math.max(0, DIR.departments.lastIndexOf('/'))), DIR.departments, '', ...(own ? [`${DIR.departments}/${own}`] : [])].map((at) => (at ? `${at}/${named}` : named)).find((p) => existsSync(join(root, p)));
}

/** A tool is read on its card. */
const pageOf = (root: string, path: string): string | undefined => [path, `${path}/card.md`, `${path.slice(0, path.lastIndexOf('/'))}/card.md`].find((p) => servable(root, p));

function nameOf(root: string, path: string, page?: string): string {
  const title = page && heading(front(read(root, page) ?? '').body);
  return title || plainName(path.replace(/\/card\.md$/, '').split('/').pop()!);
}

/** Each page once, with all that is said of it. */
function changedIn(root: string, back: LookBack, own: string | undefined): Changed[] {
  const out = new Map<string, Changed>();
  for (const { named, does } of back.changes) {
    const path = lies(root, named, own);
    if (!path) continue;
    const have = out.get(path);
    if (have) { if (does) have.does = have.does ? `${have.does}. ${does}` : does; continue; }
    const page = pageOf(root, path);
    out.set(path, { path, name: nameOf(root, path, page), ...(does ? { does } : {}), ...(page ? { page } : {}) });
  }
  return [...out.values()];
}

/** What the talk worked on that was to write the look-back: the first that names it, in the order or in the answer. */
const worksOf = (root: string, facts: HistoryFacts, path: string): string[] | undefined =>
  facts.talks.filter((t) => pageText(root, t.page).includes(path)).sort((a, b) => a.start.localeCompare(b.start))[0]?.works;

/** Read once for each gathering of the history. */
function once<T>(make: (root: string, facts: HistoryFacts) => T): (root: string, facts: HistoryFacts) => T {
  const held = new WeakMap<HistoryFacts, { value: T }>();
  return (root, facts) => {
    const have = held.get(facts) ?? { value: make(root, facts) };
    held.set(facts, have);
    return have.value;
  };
}
export const backsIn = once((root, facts): Back[] => {
  // A job that begins again keeps its name: the newest line counts.
  const begun = new Map(begunLines(read(root, pages.begun) ?? '').map((b) => [b.job, b]));
  return list(root, pages.lookbacks).files.filter((f) => f.endsWith('.md')).map((f): Back => {
    const path = `${pages.lookbacks}/${f}`;
    const back = readLookBack(read(root, path) ?? '');
    const one = { path, ts: mtime(root, path), back, begun: begun.get(f.slice(0, -3)) };
    return { ...one, changed: changedIn(root, back, writers(facts.depts, one)[0]) };
  });
});
/** Where neither the beginning nor the look-back names a shot, the talk that wrote it does. All talks are read for it, so only who asks for a shot waits. */
const placed = once((root, facts): Back[] => backsIn(root, facts).map((b) =>
  (shotOf(facts.places, b) ? b : { ...b, works: worksOf(root, facts, b.path.slice(b.path.indexOf('look-backs/'))) })));

export const learnedAbout = (root: string, facts: HistoryFacts, shot: string): LearnedBy[] => learnedOn(shot, placed(root, facts), facts.places, facts.depts);
