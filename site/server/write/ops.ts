/** One change to the film's shape, on the JSON of timeline.json. Pure; returns the change that undoes it. What changes the elements is in core/rules/elements.ts. */
import { DIR } from '../../shared/folders.ts';
import type { OpResult, TimelineOp } from '../../shared/types.ts';
import { Refused } from '../../../core/refused.ts';
import { place as spotFor, type Spot } from '../../shared/place.ts';
import { slug } from '../../../core/formats/text.ts';
import { addElement, dropElement, elementsIn, freeId, kept as words, restoreElement, setElement, setUses, takenIds } from '../../../core/rules/elements.ts';
import { GREENS, STATES } from '../../../core/formats/timeline.ts';

type Loose = Record<string, any>;

const scenes = (j: Loose): Loose[] => (j.sections as Loose[]).flatMap((s) => s.scenes as Loose[]);

function scene(j: Loose, id: string): Loose {
  const found = scenes(j).find((c) => c.id === id);
  if (!found) throw new Refused(`there is no scene "${id}"`);
  return found;
}
function place(j: Loose, id: string): { scene: Loose; index: number; shot: Loose } {
  for (const c of scenes(j)) {
    const index = (c.shots as Loose[]).findIndex((s) => s.id === id);
    if (index >= 0) return { scene: c, index, shot: c.shots[index] };
  }
  throw new Refused(`there is no shot "${id}"`);
}
function seconds(value: number): number {
  if (!Number.isFinite(value) || value < 0 || value > 3600) throw new Refused('a length is 0 to 3600 seconds');
  return Math.round(value);
}
function put(shot: Loose, key: string, value: unknown) {
  if (value === null || value === undefined) delete shot[key];
  else shot[key] = value;
}

const layoutOf = (s: Loose): Spot[] => (s.shots as Loose[]).filter((x) => x.id).map((x) => ({ id: x.id, at: x.at ?? null }));
/** The shots named, in the order and at the starts given. One that is not named stays where it is in the list. */
function arrange(s: Loose, spots: Spot[]) {
  const rank = (x: Loose) => spots.findIndex((p) => p.id === x.id);
  const named = (s.shots as Loose[]).filter((x) => rank(x) >= 0).sort((a, b) => rank(a) - rank(b));
  let next = 0;
  s.shots = (s.shots as Loose[]).map((x) => (rank(x) >= 0 ? named[next++] : x));
  for (const shot of named) put(shot, 'at', spots[rank(shot)].at || null);
}

export function applyOp(j: Loose, op: TimelineOp): OpResult {
  if (op.op === 'add') {
    const into = scene(j, op.scene);
    const name = words(op.name, 80, 'the name');
    if (!name) throw new Refused('a shot needs a name');
    const id = freeId(slug(name) || 'shot', takenIds(j));
    const domain = into.domain || into.id;
    into.shots.push({
      id, name, seconds: seconds(op.seconds), state: 'planned', line: words(op.line, 400, 'the line'),
      where: [`${DIR.areas}/${domain}/${id}`, `${DIR.output}/${domain}/${id}`],
    });
    return { id, inverse: { op: 'set', id, state: 'dropped' } };
  }
  if (op.op === 'set') {
    const { shot } = place(j, op.id);
    const inverse: TimelineOp = { op: 'set', id: op.id };
    if (op.name !== undefined) {
      const name = words(op.name, 80, 'the name');
      if (!name) throw new Refused('a shot needs a name');
      [inverse.name, shot.name] = [shot.name, name];
    }
    if (op.seconds !== undefined) [inverse.seconds, shot.seconds] = [shot.seconds, seconds(op.seconds)];
    if (op.line !== undefined) [inverse.line, shot.line] = [shot.line ?? '', words(op.line, 400, 'the line')];
    if (op.state !== undefined) {
      if (!STATES.includes(op.state)) throw new Refused(`no such state "${op.state}"`);
      [inverse.state, shot.state] = [shot.state, op.state];
    }
    return { id: op.id, inverse };
  }
  if (op.op === 'move') {
    const from = place(j, op.id);
    const into = scene(j, op.scene);
    const shot = from.shot;
    const was = shot.at as number | undefined;
    // Its old start means nothing at its new place.
    delete shot.at;
    from.scene.shots.splice(from.index, 1);
    const index = Math.max(0, Math.min(into.shots.length, Math.round(op.index)));
    into.shots.splice(index, 0, shot);
    if (op.at) shot.at = seconds(op.at);
    // Where it came from, for the director and for "Put it back"; gone again when it is back.
    const moved = shot.moved;
    if (!moved) {
      if (into !== from.scene || index !== from.index) shot.moved = { from: from.scene.id, place: from.index, ...(was ? { at: was } : {}) };
    } else if (into.id === moved.from && (into !== from.scene || index === moved.place)) delete shot.moved;
    return { id: op.id, inverse: { op: 'move', id: op.id, scene: from.scene.id, index: from.index, ...(was ? { at: was } : {}) } };
  }
  if (op.op === 'place') {
    const { scene: s } = place(j, op.id);
    const live = (s.shots as Loose[]).filter((x) => x.id && x.state !== 'dropped') as { id: string; seconds: number; at?: number }[];
    const spots = spotFor(s.seconds, live, op.id, seconds(op.at));
    if (!spots) throw new Refused('there is no free time for it there');
    const before = layoutOf(s);
    arrange(s, spots);
    return { id: op.id, inverse: { op: 'layout', scene: s.id, shots: before } };
  }
  if (op.op === 'layout') {
    const s = scene(j, op.scene);
    const before = layoutOf(s);
    arrange(s, op.shots.map((p) => ({ id: String(p.id), at: p.at === null ? null : seconds(p.at) })));
    return { id: s.id, inverse: { op: 'layout', scene: s.id, shots: before } };
  }
  if (op.op === 'sceneLength') {
    const s = scene(j, op.id);
    const before = s.seconds;
    s.seconds = seconds(op.seconds);
    return { id: op.id, inverse: { op: 'sceneLength', id: op.id, seconds: before } };
  }
  if (op.op === 'green') {
    const { shot } = place(j, op.id);
    if (op.value !== null && !GREENS.includes(op.value)) throw new Refused('green is yes, later or no');
    const before = shot.green ?? null;
    put(shot, 'green', op.value);
    return { id: op.id, inverse: { op: 'green', id: op.id, value: before } };
  }
  if (op.op === 'addElement') {
    const id = addElement(j, op.name, op.line, DIR);
    return { id, inverse: { op: 'dropElement', id } };
  }
  if (op.op === 'setElement') return { id: op.id, inverse: { op: 'setElement', id: op.id, ...setElement(j, op.id, op) } };
  if (op.op === 'uses') return { id: op.id, inverse: { op: 'uses', id: op.id, elements: setUses(j, op.id, op.elements) } };
  if (op.op === 'dropElement') return { id: op.id, inverse: { op: 'restoreElement', ...dropElement(j, op.id) } };
  if (op.op === 'restoreElement') {
    const id = restoreElement(j, op);
    return { id, inverse: { op: 'dropElement', id } };
  }
  if (op.op === 'pick') {
    const thing: Loose = elementsIn(j).find((e) => e.id === op.id) ?? place(j, op.id).shot;
    const before = (thing.pick as string | undefined) ?? null;
    put(thing, 'pick', op.path);
    return { id: op.id, inverse: { op: 'pick', id: op.id, path: before } };
  }
  if (op.op === 'next') {
    const known = takenIds(j);
    const before = (j.next as string[] | undefined) ?? [];
    j.next = [...new Set(op.list)].filter((id) => known.has(id)).slice(0, 30);
    return { id: 'next', inverse: { op: 'next', list: before } };
  }
  throw new Refused('no such change');
}
