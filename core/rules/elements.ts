/**
 * The changes to the elements of timeline.json (docs/formats/timeline.md). They are made on its JSON as it was read, so that
 * what no program knows is kept. The site and the command both call them; a change that is refused leaves no half behind,
 * since nothing is written then. Pure.
 */
import { flat, slug } from '../formats/text.ts';
import { Refused } from '../refused.ts';
import { keptUses, reaches } from './uses.ts';

export type Json = Record<string, unknown>;
/** The folders of a production in which an element has its own places. */
export interface Homes { areas: string; output: string }
export interface Renaming { name?: string; line?: string; was?: string[] }
/** All that taking an element out removed: what it takes to put it back. */
export interface Dropped { element: Json; index: number; uses: { id: string; elements: string[] }[] }

const NAME = 80;
const LINE = 400;

const objects = (v: unknown): Json[] => (Array.isArray(v) ? v.filter((x): x is Json => !!x && typeof x === 'object' && !Array.isArray(x)) : []);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

const scenesIn = (j: Json): Json[] => objects(j.sections).flatMap((s) => objects(s.scenes));
const shotsIn = (j: Json): Json[] => scenesIn(j).flatMap((c) => objects(c.shots));
export const elementsIn = (j: Json): Json[] => objects(j.elements);

/** Every id that a thing of the film has. */
export const takenIds = (j: Json): Set<string> =>
  new Set(['film', ...[...objects(j.sections), ...scenesIn(j), ...shotsIn(j), ...elementsIn(j)].map((x) => str(x.id))]);

/** `base`, or with a letter behind it where a thing has it. */
export function freeId(base: string, taken: ReadonlySet<string>): string {
  let id = base;
  for (let k = 0; taken.has(id); k++) id = `${base}-${'bcdefghijklmnopqrstuvwxyz'[k % 25]}${k >= 25 ? 'x' : ''}`;
  return id;
}

/** Words as they are kept: on one line, and not too many. */
export function kept(value: unknown, most: number, what: string): string {
  const text = flat(String(value ?? ''));
  if (text.length > most) throw new Refused(`${what} is longer than ${most} signs`);
  return text;
}
function nameGiven(value: unknown): string {
  const name = kept(value, NAME, 'the name');
  if (!name) throw new Refused('an element needs a name');
  return name;
}

function elementOf(j: Json, id: string): Json {
  const found = elementsIn(j).find((e) => e.id === id);
  if (!found) throw new Refused(`there is no element "${id}"`);
  return found;
}
/** A shot or an element: what can be made with elements. */
function holderOf(j: Json, id: string): Json {
  const found = shotsIn(j).find((s) => s.id === id) ?? elementsIn(j).find((e) => e.id === id);
  if (!found) throw new Refused(`there is no shot or element "${id}"`);
  return found;
}

/** `places`: where its work lies besides its own two folders. Gives its id. */
export function addElement(j: Json, name: unknown, line: unknown, homes: Homes, places: readonly string[] = []): string {
  const called = nameGiven(name);
  const id = freeId(slug(called) || 'element', takenIds(j));
  const own = [`${homes.output}/elements/${id}`, `${homes.areas}/elements/${id}`];
  const element = { id, name: called, line: kept(line, LINE, 'the sentence'), where: [...new Set([...places, ...own])] };
  j.elements = [...(Array.isArray(j.elements) ? j.elements : []), element];
  return id;
}

/** A new name puts the old one at the front of `was`; where `was` is given, it stands as given. Gives what stood before. */
export function setElement(j: Json, id: string, change: Renaming): Renaming {
  const element = elementOf(j, id);
  const before: Renaming = {};
  const was = strings(element.was);
  if (change.name !== undefined || change.was !== undefined) [before.name, before.was] = [str(element.name), was];
  let next = change.was && strings(change.was);
  if (change.name !== undefined) {
    const name = nameGiven(change.name);
    if (!next && name !== element.name) next = [...new Set([str(element.name), ...was])].filter((old) => old && old !== name);
    element.name = name;
  }
  if (next?.length) element.was = next;
  else if (next) delete element.was;
  if (change.line !== undefined) [before.line, element.line] = [str(element.line), kept(change.line, LINE, 'the sentence')];
  return before;
}

/** What a shot or an element is made with, all at once. Gives the list that stood before. */
export function setUses(j: Json, id: string, ids: readonly string[]): string[] {
  const holder = holderOf(j, id);
  const wanted = [...new Set(strings(ids))];
  const names = new Map(elementsIn(j).map((e) => [str(e.id), str(e.name) || str(e.id)]));
  const unknown = wanted.find((used) => !names.has(used));
  if (unknown !== undefined) throw new Refused(`there is no element "${unknown}"`);
  const links = keptUses(elementsIn(j).map((e) => ({ id: str(e.id), uses: e === holder ? [] : strings(e.uses) })));
  if (names.has(id)) refuseRing(links, names, id, wanted);
  const before = strings(holder.uses).filter((used) => names.has(used));
  if (wanted.length) holder.uses = wanted;
  else delete holder.uses;
  return before;
}
function refuseRing(links: ReadonlyMap<string, readonly string[]>, names: ReadonlyMap<string, string>, id: string, wanted: readonly string[]): void {
  const back = wanted.find((used) => reaches(links, used, id));
  if (back === undefined) return;
  if (back === id) throw new Refused(`"${names.get(id)}" cannot use itself`);
  throw new Refused(`"${names.get(id)}" cannot use "${names.get(back)}": "${names.get(back)}" is already made with "${names.get(id)}", so the links would form a ring`);
}

/** Out of the list, and out of every `uses`. No file is touched. A list that is emptied stays, so that it can be filled as it was. */
export function dropElement(j: Json, id: string): Dropped {
  const element = elementOf(j, id);
  const list = j.elements as unknown[];
  const index = list.indexOf(element);
  list.splice(index, 1);
  const uses = [...shotsIn(j), ...elementsIn(j)].filter((h) => strings(h.uses).includes(id)).map((holder) => {
    const elements = strings(holder.uses);
    holder.uses = elements.filter((used) => used !== id);
    return { id: str(holder.id), elements };
  });
  return { element, index, uses };
}

/** A place below the production's folder, written with slashes or not. */
const inside = (place: string): boolean => !/^([/\\]|[a-z]:)/i.test(place) && !place.split(/[/\\]/).includes('..');

/** The undo of `dropElement`. A user of it that has gone since is passed over; one whose list was changed since keeps the change. */
export function restoreElement(j: Json, { element, index, uses }: Dropped): string {
  const id = str(element?.id);
  if (!/^[\w-]+$/.test(id) || !str(element.name) || !strings(element.where).every(inside)) throw new Refused('that is not an element that was taken out');
  if (takenIds(j).has(id)) throw new Refused(`"${id}" is the name of another thing by now`);
  const list = Array.isArray(j.elements) ? j.elements : (j.elements = []) as unknown[];
  list.splice(Math.max(0, Math.min(list.length, Math.round(index) || 0)), 0, element);
  for (const user of objects(uses)) {
    const holder = [...shotsIn(j), ...elementsIn(j)].find((h) => h.id === user.id);
    if (!holder) continue;
    const [now, was] = [strings(holder.uses), strings(user.elements)];
    const untouched = JSON.stringify(now) === JSON.stringify(was.filter((used) => used !== id));
    if (untouched) holder.uses = was;
    else if (!now.includes(id)) holder.uses = [...now, id];
  }
  return id;
}
