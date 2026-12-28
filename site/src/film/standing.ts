/** What their verdicts do to a picture: what still counts as made, and which of several is the better judged. What stands in front: front.ts. Pure. */
import type { Media, Shot } from '../../shared/types.ts';

const RANK = { loved: 0, liked: 1, unjudged: 2, mixed: 3, refused: 4 };
const at = (m: Media) => m.shownAt ?? m.mtime;

/** The better judged first, for sorting: loved, liked, not judged, mixed, refused. */
export const byGrade = (a: Media, b: Media): number => RANK[a.grade ?? 'unjudged'] - RANK[b.grade ?? 'unjudged'];

/** The best judged one: loved, liked, then the newest unjudged, then mixed. A refused one only when there is no other. */
export function standing(media: Media[]): Media | undefined {
  return [...media].sort((a, b) => byGrade(a, b) || at(b) - at(a))[0];
}

/** A shot stands for its time: not dropped, and not refused. */
export const counts = (shot: Shot): boolean => shot.state !== 'dropped' && stillMade(shot);

/** False when the newest judged film was refused and nothing newer has been shown since. */
export function stillMade(shot: Shot): boolean {
  const last = shot.media.filter((m) => m.kind === 'video' && m.grade).sort((a, b) => at(b) - at(a))[0];
  if (last?.grade !== 'refused') return true;
  return shot.media.some((m) => m.kind !== 'audio' && m.grade !== 'refused' && (m.shownAt ?? 0) > at(last));
}
