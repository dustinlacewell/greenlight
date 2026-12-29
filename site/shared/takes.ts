/**
 * What lies inside a shot: its takes, and the pieces and tests that were made on the way to it. One take stands for the
 * shot (docs/formats/cut.md). Pure.
 */
import type { Cut } from './cut.ts';
import type { Heart, Media, Shot } from './types.ts';

const inPieces = (shot: Shot): ReadonlySet<string> => new Set((shot.pieces ?? []).flatMap((p) => p.media.map((m) => m.path)));

/** Its films that were shown to the owner, newest first. A film of a piece is never a take. */
export function takesOf(shot: Shot): Media[] {
  const pieces = inPieces(shot);
  return shot.media.filter((m) => m.kind === 'video' && m.shownAt && !pieces.has(m.path)).sort((a, b) => b.shownAt! - a.shownAt!);
}

/** `name`: what the crew calls it, where it is one of the named pieces. */
export interface Inside { media: Media; name?: string }

const KINDS = { video: 0, image: 1, audio: 2 };
/** Everything else that was made for it: the named pieces, then what was found, films before pictures before sounds. */
export function piecesOf(shot: Shot): Inside[] {
  const named = (shot.pieces ?? []).flatMap((p) => p.media.map((media) => ({ media, name: p.name })));
  const known = new Set([...inPieces(shot), ...takesOf(shot).map((m) => m.path)]);
  const found = shot.media.filter((m) => !known.has(m.path)).sort((a, b) => KINDS[a.kind] - KINDS[b.kind] || b.mtime - a.mtime);
  return [...named, ...found.map((media) => ({ media }))];
}

/** Every film of it, whatever it is: a clip may be any of them. */
export const filmIn = (shot: Shot, file: string): Media | undefined =>
  [...shot.media, ...(shot.pieces ?? []).flatMap((p) => p.media)].find((m) => m.path === file && m.kind === 'video');

/** The files that have a heart as they look now. */
export const lovedFiles = (hearts: Heart[]): ReadonlySet<string> => new Set(hearts.filter((h) => h.same).map((h) => h.file));

/** The one the owner chose, else the newest with a heart, else the newest. */
export function takeOf(shot: Shot, stands: Cut['stands'], loved: ReadonlySet<string>): Media | undefined {
  const takes = takesOf(shot);
  return takes.find((m) => m.path === stands[shot.id]) ?? takes.find((m) => loved.has(m.path)) ?? takes[0];
}
