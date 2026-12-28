/** What Cooking says of a piece of work. Only what is known. Pure. */
import type { CameOut, CardRow } from '../../shared/effort.ts';
import { hour, span } from '../ui/format.ts';

const MIN = 60_000;
export const farWords = ({ done, of }: Pick<CardRow, 'done' | 'of'>): string | undefined =>
  (done === undefined ? undefined : of ? `${done} of ${of} pictures` : done === 1 ? '1 picture so far' : `${done} pictures so far`);

/** 0 to 1, where all of it is known. */
export const farPart = ({ done, of }: Pick<CardRow, 'done' | 'of'>): number | undefined => (done !== undefined && of ? Math.min(1, done / of) : undefined);

export const readyWords = (ready: number | undefined, now: number): string | undefined =>
  (ready === undefined ? undefined : ready > now ? `ready about ${hour(ready)}` : `was planned for ${hour(ready)}`);

/** The age of the picture on show; one from before this turn is not passed off as new. */
export function faceWords({ face, since }: Pick<CardRow, 'face' | 'since'>, now: number): string | undefined {
  if (!face) return undefined;
  if (face.mtime < since - MIN) return `No picture of this turn yet. This one is from ${hour(face.mtime)}.`;
  const age = Math.floor((now - face.mtime) / MIN);
  return `The newest picture, ${age < 1 ? 'just now' : `${age} min ago`}`;
}

export const waitWords = (since: number, now: number): string => (now - since < MIN ? 'just came' : `has waited ${span(Math.floor((now - since) / MIN))}`);

export const tookWords = ({ seconds }: Pick<CameOut, 'seconds'>): string =>
  (seconds < 60 ? `took ${Math.max(1, Math.round(seconds))} sec` : `took ${span(Math.round(seconds / 60))}`);

/** Work that made a picture, and work that made none; each keeps its order. */
export const byPicture = (came: CameOut[]) => ({ shown: came.filter((r) => r.face), without: came.filter((r) => !r.face) });
