/** timeline.json: the film as its owner sees it, in parts, scenes and shots, and the elements they are made with (docs/formats/timeline.md). Pure. */
import { Refused } from '../refused.ts';
import { keptUses } from '../rules/uses.ts';
import { unix } from './text.ts';

export type ShotState = 'planned' | 'concept' | 'test' | 'shown' | 'loved' | 'done' | 'dropped';
export type Green = 'yes' | 'later' | 'no';

export interface RawShot {
  id: string; name: string; seconds: number; at?: number; moved?: { from: string; place: number; at?: number }; state: ShotState; line: string; where: string[]; green?: Green; pick?: string; pieces?: RawPiece[]; /** the ids of the elements it is made with */ uses?: string[];
}
export interface RawPiece { name: string; where: string[] }
/** A thing that is made better by itself. `was`: the names it had before, newest first. */
export interface RawElement { id: string; name: string; was?: string[]; line: string; where: string[]; uses?: string[]; pick?: string }
export interface RawScene { id: string; name: string; seconds: number; domain: string; knows: string; shelf: string[]; shots: RawShot[] }
export interface RawSection { id: string; name: string; scenes: RawScene[] }
export interface Timeline { title: string; minutes: number; sections: RawSection[]; elements: RawElement[]; next: string[]; bad: string[]; /** it is kept in a timeline.json, which the site may change */ editable?: boolean }

export const GREENS: readonly Green[] = ['yes', 'later', 'no'];
export const STATES: ShotState[] = ['planned', 'concept', 'test', 'shown', 'loved', 'done', 'dropped'];
type Loose = Record<string, unknown>;
const str = (v: unknown, or = '') => (typeof v === 'string' ? v : or);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const list = (v: unknown): Loose[] => (Array.isArray(v) ? v.filter((x): x is Loose => !!x && typeof x === 'object') : []);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** `where`: one place, or several. A piece without a name or a place is passed over. */
const pieces = (v: unknown): RawPiece[] => list(v)
  .map((p) => ({ name: str(p.name), where: typeof p.where === 'string' ? [p.where] : strings(p.where) }))
  .filter((p) => p.name && p.where.length);

function shot(s: Loose, bad: string[]): RawShot[] {
  if (!str(s.id)) {
    bad.push(`timeline.json: a shot without an id was passed over (${str(s.name, 'no name')})`);
    return [];
  }
  const state = STATES.includes(s.state as ShotState) ? (s.state as ShotState) : 'planned';
  const green = GREENS.includes(s.green as Green) ? (s.green as Green) : undefined;
  const m = (s.moved ?? {}) as Loose;
  const moved = str(m.from) ? { from: str(m.from), place: num(m.place), at: num(m.at) || undefined } : undefined;
  return [{
    moved, id: str(s.id), name: str(s.name, str(s.id)), seconds: num(s.seconds), state, line: str(s.line),
    where: strings(s.where), green, pick: str(s.pick) || undefined, at: num(s.at) || undefined, pieces: pieces(s.pieces), uses: strings(s.uses),
  }];
}

/** An id belongs to one thing only: an element with none, or with one that is taken, is passed over. */
function elements(v: unknown, sections: readonly RawSection[], bad: string[]): RawElement[] {
  const taken = new Set(['film', ...sections.flatMap((s) => [s.id, ...s.scenes.flatMap((c) => [c.id, ...c.shots.map((x) => x.id)])])]);
  const read = list(v).flatMap((e) => {
    const id = str(e.id);
    if (!id || taken.has(id)) {
      bad.push(`timeline.json: an element ${id ? 'with an id that is taken' : 'without an id'} was passed over (${id || str(e.name, 'no name')})`);
      return [];
    }
    taken.add(id);
    const was = strings(e.was);
    return [{
      id, name: str(e.name, id), ...(was.length ? { was } : {}), line: str(e.line), where: strings(e.where),
      uses: strings(e.uses), ...(str(e.pick) ? { pick: str(e.pick) } : {}),
    }];
  });
  const kept = keptUses(read);
  return read.map((e): RawElement => ({ ...e, uses: kept.get(e.id) }));
}

/** A shot is made with those of its ids that are elements. */
function keepShotUses(sections: readonly RawSection[], there: readonly RawElement[]): void {
  const known = new Set(there.map((e) => e.id));
  for (const shot of shotsOf({ sections: [...sections] })) {
    const uses = [...new Set(shot.uses)].filter((id) => known.has(id));
    shot.uses = uses.length ? uses : undefined;
  }
}

/** The file as it is, for a change to it: what no program knows stays in it. */
export const TIMELINE_JSON = {
  parse(text: string): Record<string, unknown> {
    try { return JSON.parse(text.replace(/^\uFEFF/, '')) as Record<string, unknown>; } catch {
      throw new Refused('timeline.json could not be read, so nothing was changed');
    }
  },
  print: (json: Record<string, unknown>): string => `${JSON.stringify(json, null, 1)}\n`,
};

/** A broken part is passed over with a mark; a broken file gives an empty film. */
export function readTimeline(text: string): Timeline {
  const bad: string[] = [];
  let j: Loose;
  try {
    j = JSON.parse(unix(text)) as Loose;
  } catch {
    return { title: 'The film', minutes: 0, sections: [], elements: [], next: [], bad: ['timeline.json could not be read'] };
  }
  const film = (j.film ?? {}) as Loose;
  const sections = list(j.sections).filter((s) => str(s.id)).map((s) => ({
    id: str(s.id), name: str(s.name, str(s.id)),
    scenes: list(s.scenes).filter((c) => str(c.id)).map((c) => ({
      id: str(c.id), name: str(c.name, str(c.id)), seconds: num(c.seconds), domain: str(c.domain, str(c.id)),
      knows: str(c.knows), shelf: strings(c.shelf), shots: list(c.shots).flatMap((x) => shot(x, bad)),
    })),
  }));
  const there = elements(j.elements, sections, bad);
  keepShotUses(sections, there);
  return { title: str(film.title, 'The film'), minutes: num(film.minutes), sections, elements: there, next: strings(j.next), bad };
}

/** Every shot, in the order of the film. */
export const shotsOf = (t: Pick<Timeline, 'sections'>): RawShot[] => t.sections.flatMap((s) => s.scenes).flatMap((c) => c.shots);
/** All that has versions: the shots, then the elements. */
export const versionedOf = (t: Pick<Timeline, 'sections' | 'elements'>): (RawShot | RawElement)[] => [...shotsOf(t), ...t.elements];
