/** The versions of a shot, and the one that is current: it lies in the film wherever the shot does (docs/formats/cut.md). Pure. */
import type { Cut } from './cut.ts';
import type { Media, Shot } from './types.ts';

/** Its films that were shown to the owner, newest first. What was made on the way to it, its `pieces`, is no version. */
export function takesOf(shot: Shot): Media[] {
  const pieces = new Set((shot.pieces ?? []).flatMap((p) => p.media.map((m) => m.path)));
  return shot.media.filter((m) => m.kind === 'video' && m.shownAt && !pieces.has(m.path)).sort((a, b) => b.shownAt! - a.shownAt!);
}

/** The one the owner chose, else the shot's best; where that is a picture, the newest film they were shown and did not refuse. */
export function currentOf(shot: Shot, stands: Cut['stands']): Media | undefined {
  const chosen = shot.media.find((m) => m.path === stands[shot.id] && m.kind === 'video');
  return chosen ?? (shot.best?.kind === 'video' ? shot.best : takesOf(shot).find((m) => m.grade !== 'refused'));
}

/** A version of a shot: its number in the order they were made, and whether it is the one that lies in the film. */
export interface Version { media: Media; n: number; current: boolean }
/** Those that were shown to the owner, and the current one, which stands among them however it came to be it. The newest first. */
export function shotVersions(shot: Shot, stands: Cut['stands']): Version[] {
  const current = currentOf(shot, stands);
  const all = new Map([...takesOf(shot), ...(current ? [current] : [])].map((m) => [m.path, m]));
  return [...all.values()].sort((a, b) => a.mtime - b.mtime || a.path.localeCompare(b.path))
    .map((media, i) => ({ media, n: i + 1, current: media.path === current?.path })).reverse();
}
