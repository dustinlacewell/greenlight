/** The versions of a shot or an element, and the one that is current: a shot's lies in the film wherever the shot does (docs/formats/cut.md). Pure. */
import type { Cut } from './cut.ts';
import type { Media, Shot } from './types.ts';
import type { MediaKind } from '../../core/formats/kinds.ts';

/** As much of a shot or an element as its versions are told from. */
type Filmed = Pick<Shot, 'id' | 'media' | 'best' | 'pieces' | 'pick'>;

/** A shot has a state, an element none. */
const isShot = (thing: object): boolean => 'state' in thing;
const FILM: readonly MediaKind[] = ['video'];
const ANY: readonly MediaKind[] = ['video', 'image', 'audio'];
/** The kinds of file a thing may stand as. A shot is filmed; an element is one thing to look at or to listen to. */
export const standsAs = (thing: object): readonly MediaKind[] => (isShot(thing) ? FILM : ANY);

/** Did the owner have it before their eyes? Of an element also what they judged without its being sent, or what was picked for it: much of an element is older than the element. */
const wasSeen = (thing: Filmed, m: Media): boolean => !!m.shownAt || (!isShot(thing) && (!!m.grade || m.path === thing.pick));
const seenAt = (m: Media): number => m.shownAt ?? m.mtime;

/** Those of its files that the owner has seen and that it may stand as, newest first. What was made on the way to it, its `pieces`, is no version. */
export function takesOf(shot: Filmed): Media[] {
  const pieces = new Set((shot.pieces ?? []).flatMap((p) => p.media.map((m) => m.path)));
  const kinds = standsAs(shot);
  return shot.media.filter((m) => kinds.includes(m.kind) && wasSeen(shot, m) && !pieces.has(m.path)).sort((a, b) => seenAt(b) - seenAt(a));
}

/** May its best file be the current one though nobody chose it? Of an element, what was neither shown, picked nor liked is a test. */
const mayLead = (thing: Filmed, m: Media): boolean =>
  standsAs(thing).includes(m.kind) && (isShot(thing) || !!m.shownAt || m.grade === 'loved' || m.grade === 'liked' || m.path === thing.pick);

/** The one the owner chose, else its best; where that may not lead, the newest they were shown and did not refuse. */
export function currentOf(shot: Filmed, stands: Cut['stands']): Media | undefined {
  const chosen = shot.media.find((m) => m.path === stands[shot.id] && standsAs(shot).includes(m.kind));
  return chosen ?? (shot.best && mayLead(shot, shot.best) ? shot.best : takesOf(shot).find((m) => m.grade !== 'refused'));
}

/** A version of a shot: its number in the order they were made, and whether it is the one that lies in the film. */
export interface Version { media: Media; n: number; current: boolean }
/** Those that were shown to the owner, and the current one, which stands among them however it came to be it. The newest first. */
export function shotVersions(shot: Filmed, stands: Cut['stands']): Version[] {
  const current = currentOf(shot, stands);
  const all = new Map([...takesOf(shot), ...(current ? [current] : [])].map((m) => [m.path, m]));
  return [...all.values()].sort((a, b) => a.mtime - b.mtime || a.path.localeCompare(b.path))
    .map((media, i) => ({ media, n: i + 1, current: media.path === current?.path })).reverse();
}
