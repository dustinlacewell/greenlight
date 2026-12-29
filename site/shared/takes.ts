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
