/** timeline.json: the film as its owner sees it, in parts, scenes and shots (docs/formats/timeline.md). Pure. */
import { unix } from './text.ts';

export type ShotState = 'planned' | 'concept' | 'test' | 'shown' | 'loved' | 'done' | 'dropped';
export type Green = 'yes' | 'later' | 'no';

export interface RawShot {
  id: string; name: string; seconds: number; at?: number; moved?: { from: string; place: number; at?: number }; state: ShotState; line: string; where: string[]; green?: Green; pick?: string; pieces?: RawPiece[];
}
export interface RawPiece { name: string; where: string[] }
export interface RawScene { id: string; name: string; seconds: number; domain: string; knows: string; shelf: string[]; shots: RawShot[] }
export interface RawSection { id: string; name: string; scenes: RawScene[] }
export interface Timeline { title: string; minutes: number; sections: RawSection[]; next: string[]; bad: string[]; /** it is kept in a timeline.json, which the site may change */ editable?: boolean }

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
    where: strings(s.where), green, pick: str(s.pick) || undefined, at: num(s.at) || undefined, pieces: pieces(s.pieces),
  }];
}

/** A broken part is passed over with a mark; a broken file gives an empty film. */
export function readTimeline(text: string): Timeline {
  const bad: string[] = [];
  let j: Loose;
  try {
    j = JSON.parse(unix(text)) as Loose;
  } catch {
    return { title: 'The film', minutes: 0, sections: [], next: [], bad: ['timeline.json could not be read'] };
  }
  const film = (j.film ?? {}) as Loose;
  const sections = list(j.sections).filter((s) => str(s.id)).map((s) => ({
    id: str(s.id), name: str(s.name, str(s.id)),
    scenes: list(s.scenes).filter((c) => str(c.id)).map((c) => ({
      id: str(c.id), name: str(c.name, str(c.id)), seconds: num(c.seconds), domain: str(c.domain, str(c.id)),
      knows: str(c.knows), shelf: strings(c.shelf), shots: list(c.shots).flatMap((x) => shot(x, bad)),
    })),
  }));
  return { title: str(film.title, 'The film'), minutes: num(film.minutes), sections, next: strings(j.next), bad };
}

/** Every shot, in the order of the film. */
export const shotsOf = (t: Pick<Timeline, 'sections'>): RawShot[] => t.sections.flatMap((s) => s.scenes).flatMap((c) => c.shots);
