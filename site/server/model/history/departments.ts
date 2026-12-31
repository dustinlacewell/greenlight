/** Which departments had a hand in something: told by who speaks, or by the title and the pages of a talk. Pure. */
import { whose, type Beginning, type Named } from '../../../../core/rules/whose.ts';
import type { HistoryDept } from '../../../shared/history.ts';
import { plainName } from '../studio-words.ts';
import { worked, type TalkRow } from '../studio-talks.ts';

const words = (text: string) => text.toLowerCase().split(/[^a-z]+/).filter(Boolean);

export function departmentsOf(departments: (string | Named)[], beginnings: Beginning[] = []) {
  const some = departments.map((d): Named => (typeof d === 'string' ? { id: d, was: [] } : d));
  const all: HistoryDept[] = some.map(({ id }) => ({ id, name: plainName(id) }));
  const { named, names, inOrder, ofVoice, ofWho, ofFile, calls } = whose(some, beginnings);
  return {
    all, named, inOrder, ofVoice, ofWho, ofFile, calls,
    /** the words by which one is called in a talk */
    voices: new Set([...names].filter((n) => !n.includes('-'))),
    nameOf: (id: string) => all.find((d) => d.id === id)?.name ?? plainName(id),
    ofVoices: (who: string[]): string[] => inOrder(who.flatMap(ofWho)),
    /** "Room: Sound", "Handbooks: light, sound", or a page of the department it worked on. */
    ofTalk: (t: Pick<TalkRow, 'title' | 'works'>): string[] => {
      const said = words(t.title);
      const [first, second] = [said[0], t.title.includes(':') ? words(t.title.slice(t.title.indexOf(':'))) : []];
      return inOrder([...[first, ...second].flatMap((w) => named(w ?? '') ?? []),
        ...worked(t as TalkRow).flatMap((w) => { const id = /^departments\/([^/]+)/.exec(w)?.[1]; return id && id !== 'production' ? named(id) ?? [] : []; })]);
    },
  };
}
export type Departments = ReturnType<typeof departmentsOf>;
