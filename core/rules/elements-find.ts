/** Finding an element by words, and telling which there are already that come close to a new one. Pure. */
import type { RawElement, RawShot } from '../formats/timeline.ts';
import { words } from '../formats/text.ts';

type Made = Pick<RawShot, 'id' | 'name' | 'uses'>;
/** The shots and elements that are made with it. */
export const usersOf = <M extends Made>(id: string, made: readonly M[]): M[] => made.filter((m) => m.uses?.includes(id));

/** Every word is found in its id, its name, an earlier name, its sentence, or the name of something it is linked to. */
export function findElements(elements: readonly RawElement[], shots: readonly RawShot[], asked: readonly string[]): RawElement[] {
  const made: Made[] = [...shots, ...elements];
  const wanted = words(asked.join(' ').toLowerCase());
  return elements.filter((e) => {
    const linked = [...usersOf(e.id, made), ...elements.filter((o) => e.uses?.includes(o.id))];
    const text = [e.id, e.name, ...(e.was ?? []), e.line, ...linked.map((l) => l.name)].join('\n').toLowerCase();
    return wanted.every((word) => text.includes(word));
  });
}

/** Words that say nothing about what a thing is. */
const SMALL = new Set('a an and are as at by for from in into is it its of on or over that the their them there to under with'.split(' '));
/** The words of a text that tell things apart, without the s of many. */
const telling = (text: string): Set<string> => new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u)
  .filter((w) => w && !SMALL.has(w)).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w)));

/** Those that share the most words with a name and a sentence; none that shares no word. */
export function closest(elements: readonly RawElement[], name: string, line: string, most = 3): RawElement[] {
  const wanted = telling(`${name} ${line}`);
  return elements.map((e) => ({ e, shared: [...telling([e.name, ...(e.was ?? []), e.line].join(' '))].filter((w) => wanted.has(w)).length }))
    .filter((x) => x.shared).sort((a, b) => b.shared - a.shared).slice(0, most).map((x) => x.e);
}
