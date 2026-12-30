/** How a shot or a scene stands, said one way: it waits for them, wears their mark, is being made, or has no film. Pure. */
import type { Grade } from '../../../core/formats/verdicts.ts';
import type { Scene, Shot, State } from '../../shared/types.ts';
import { standing, stillMade } from '../film/standing.ts';
import { STANDING } from '../ui/words.ts';

export type Standing = { kind: keyof typeof STANDING } | { kind: 'mark'; grade: Grade };

export interface Marked {
  /** ids of what waits for their word */
  waits: ReadonlySet<string>;
  /** ids of what is being made now */
  making: ReadonlySet<string>;
}

/** What the crew says it is at: the efforts in the making, the director's lines, and the open work of the board. */
export const makingOf = (film: Pick<State, 'now' | 'board' | 'underWay'>): Set<string> => new Set([
  ...film.underWay,
  ...(film.now?.making?.map((l) => l.id) ?? []),
  ...film.board.filter((r) => !r.closed).map((r) => r.scene),
]);

/** The ids of what waits for their word, a question of ours too. */
export const waitsOf = (cards: { thing: string }[]): Set<string> => new Set(cards.map((c) => c.thing));

/** Films and pictures they have had before them. */
const theirs = (shot: Shot) => shot.media.filter((m) => m.kind !== 'audio' && (m.shownAt || m.grade));

export function shotStanding(shot: Shot, { waits, making }: Marked): Standing {
  if (shot.state === 'dropped') return { kind: 'dropped' };
  if (waits.has(shot.id)) return { kind: 'waits' };
  const had = theirs(shot);
  const best = stillMade(shot) ? standing(had.filter((m) => m.grade))?.grade : 'refused';
  if (best) return { kind: 'mark', grade: best };
  if (making.has(shot.id)) return { kind: 'making' };
  return { kind: had.length || shot.media.some((m) => m.kind === 'video') ? 'film' : 'none' };
}

const RANK: Grade[] = ['loved', 'liked', 'mixed', 'refused'];

export function sceneStanding(scene: Scene, marked: Marked): Standing {
  const shots = scene.shots.filter((s) => s.state !== 'dropped').map((s) => shotStanding(s, marked));
  const has = (kind: Standing['kind']) => shots.some((s) => s.kind === kind);
  if (marked.waits.has(scene.id) || has('waits')) return { kind: 'waits' };
  if (marked.making.has(scene.id) || has('making')) return { kind: 'making' };
  const grade = RANK.find((g) => shots.some((s) => s.kind === 'mark' && s.grade === g));
  if (grade) return { kind: 'mark', grade };
  return { kind: has('film') ? 'film' : 'none' };
}

export const standingWords = (s: Standing): string => (s.kind === 'mark' ? s.grade : STANDING[s.kind]);
