/** Which departments had a hand in something: told by the voices of a room, or by the title and the pages of a talk. Pure. */
import type { HistoryDept } from '../../../shared/history.ts';
import { plainName } from '../studio-words.ts';
import { worked, type TalkRow } from '../studio-talks.ts';

const words = (text: string) => text.toLowerCase().split(/[^a-z]+/).filter(Boolean);

export function departmentsOf(ids: string[]) {
  const all: HistoryDept[] = ids.map((id) => ({ id, name: plainName(id) }));
  /** "light" is "light-and-sky": a voice has the first word of its department. */
  const short = new Map(ids.map((id) => [id.split('-')[0], id]));
  const ofVoice = (who: string): string | undefined => {
    const w = words(who).filter((x) => x !== 'the' && x !== 'maker');
    return /^director$/i.test(who.trim()) ? undefined : short.get(w[0] ?? '');
  };
  const inOrder = (some: Iterable<string>): string[] => { const have = new Set(some); return ids.filter((id) => have.has(id)); };
  return {
    all, ofVoice, inOrder,
    voices: new Set(short.keys()),
    nameOf: (id: string) => all.find((d) => d.id === id)?.name ?? plainName(id),
    ofVoices: (who: string[]): string[] => inOrder(who.flatMap((w) => ofVoice(w) ?? [])),
    /** "Room: Sound", "Handbooks: light, sound", or a page of the department it worked on. */
    ofTalk: (t: Pick<TalkRow, 'title' | 'works'>): string[] => {
      const said = words(t.title);
      const [first, second] = [said[0], t.title.includes(':') ? words(t.title.slice(t.title.indexOf(':'))) : []];
      return inOrder([...[first, ...second].flatMap((w) => short.get(w ?? '') ?? []),
        ...worked(t as TalkRow).flatMap((w) => { const id = /^departments\/([^/]+)/.exec(w)?.[1]; return id && id !== 'production' && ids.includes(id) ? [id] : []; })]);
    },
  };
}
export type Departments = ReturnType<typeof departmentsOf>;
