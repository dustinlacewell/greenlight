/** The shots of a film, and which of them a file or a line of writing is about. Pure. */
import { shotsOf, type Timeline } from '../formats/timeline.ts';
import { escaped } from '../formats/text.ts';

/** `where`: its places. `pieces`: the tries that lie inside it. A place is a folder, a file, or a name with `*` in it. `pick`: the file they chose. */
export interface Shot { id: string; name: string; where: string[]; pieces?: { where: string[] }[]; pick?: string }
/** `file`: the picture or film. `source`: the page it was written in. */
export interface About { file?: string; source?: string; text?: string }

/** Does the file lie at this place? */
export function under(path: string, place: string): boolean {
  const p = place.replace(/\/+$/, '');
  if (!p.includes('*')) return path === p || path.startsWith(`${p}/`);
  return new RegExp(`^${escaped(p).replace(/\\\*/g, '[^/]*')}(/.*)?$`, 'i').test(path);
}

/** Where the work on a shot lies: its own places, and those of the tries that lie inside it. */
export const placesOf = (shot: Shot): string[] => [...shot.where, ...(shot.pieces ?? []).flatMap((p) => p.where)];

function isNamed(shot: Shot, text: string): boolean {
  const capitals = shot.name === shot.name.toUpperCase();
  const byName = shot.name.length >= 4 && new RegExp(`\\b${escaped(shot.name)}\\b`, capitals ? '' : 'i').test(text);
  const byId = shot.id.includes('-') && new RegExp(`(^|[^\\w-])${escaped(shot.id)}($|[^\\w-])`).test(text);
  return byName || byId || placesOf(shot).some((w) => w.includes('/') && text.includes(w.replace(/\*.*$/, '')));
}

export function isAbout(shot: Shot, a: About): boolean {
  const places = placesOf(shot);
  if ([a.file, a.source].some((p) => !!p && (p === shot.pick || places.some((w) => under(p, w))))) return true;
  return !!a.text && isNamed(shot, a.text);
}
/** An element as the rules of shots see it: by its places and its id, never by its name, which may change at any time. */
export const asShot = ({ id, where, pick }: { id: string; where: string[]; pick?: string }): Shot => ({ id, name: '', where, pick });
/** All that a file or a showing can be a version of: the shots, then the elements. */
export const seenAsShots = (t: Pick<Timeline, 'sections' | 'elements'>): Shot[] => [...shotsOf(t), ...t.elements.map(asShot)];

/** The first shot this is about. */
export const firstShot = <S extends Shot>(shots: readonly S[], a: About): S | undefined => shots.find((s) => isAbout(s, a));
