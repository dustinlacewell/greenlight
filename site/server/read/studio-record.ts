/** The record of talks: its index, and the facts that follow from it. */
import { DIR, long, pages, workName } from '../../shared/folders.ts';
import { talkFacts, type TalkRow } from '../model/studio-talks.ts';
import type { StudioTalk } from '../../shared/studio-types.ts';
import { isFolder, list, read } from './studio-disk.ts';
import { came, front, snippet } from './studio-parse.ts';
import { pageTurns } from '../../../core/formats/record.ts';

export function rows(root: string): TalkRow[] {
  try {
    const all = JSON.parse(read(root, pages.index) ?? '[]');
    const departments = list(root, DIR.departments).folders;
    return (Array.isArray(all) ? all : []).filter((r) => r && typeof r.page === 'string' && typeof r.start === 'string'
      && typeof r.title === 'string' && Array.isArray(r.works))
      .map((r) => ({ ...r, last: r.last ?? r.start, model: r.model ?? '', works: r.works.map((w: unknown) => workName(String(w), departments)) }));
  } catch {
    return [];
  }
}

const body = (root: string, path: string) => front(read(root, path) ?? '').body;

/** The talks with how each ended. Apart from talksOf, which is also asked only to count. */
export const withCame = (root: string, talks: StudioTalk[]): StudioTalk[] => talks.map((t) => {
  const handBack = pageTurns(body(root, t.path)).filter((turn) => turn.who === 'maker').pop();
  return { ...t, handedBack: !!handBack, came: handBack && came(handBack.text) };
});

const newest = (a: StudioTalk, b: StudioTalk) => b.start.localeCompare(a.start);

let told: { key: string; facts: Map<string, StudioTalk> } | undefined;
/** Worked out once for each writing of the index, not once for each department. */
function factsOf(root: string, all: TalkRow[]): Map<string, StudioTalk> {
  const key = `${root}|${read(root, pages.index)}`;
  if (told?.key !== key) told = { key, facts: talkFacts(all, (path) => isFolder(root, long(path))) };
  return told.facts;
}

export function talksOf(root: string, keep: (row: TalkRow) => boolean): StudioTalk[] {
  const all = rows(root);
  const facts = factsOf(root, all);
  return all.filter(keep).map((r) => facts.get(r.page)!).sort(newest);
}

/** All talks, or those whose title or words hold what is searched for. */
export function search(root: string, words: string): { talks: StudioTalk[]; all: number } {
  const every = talksOf(root, () => true);
  const q = words.trim().toLowerCase();
  if (!q) return { talks: withCame(root, every), all: every.length };
  const talks = every.flatMap((t) => {
    const found = snippet(body(root, t.path), q);
    return found || t.title.toLowerCase().includes(q) ? [{ ...t, snippet: found }] : [];
  });
  return { talks: withCame(root, talks), all: every.length };
}
