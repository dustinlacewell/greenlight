/** Where a frame they marked is kept, beside the line in the notes: one name, and two files of that name. Pure. */
import { asFolder, pages } from './folders.ts';
import type { Entry } from './types.ts';

/** `when`: "2026-12-27 03:10". `second`: none for a picture. `id`: the answer it came with, so that the same answer sent twice has one name. */
export const markedName = (thing: string, when: string, second: number | undefined, id: string): string =>
  `${pages.marks}/${asFolder(thing)}/${when.replace(' ', '-').replace(':', '')}${second === undefined ? '' : `-at-${Math.floor(second)}s`}-${id.replace(/[^\w]/g, '').slice(-6)}`;

/** The picture with their drawing on it. Where the film was gone there is none, and the line names the lines alone. */
export const pictureOf = (marked?: string): string | undefined => (marked?.endsWith('.png') ? marked : undefined);

/** A mark, words, pictures, or a frame they drew on: any of them is something they said. */
export const saidSomething = (e: Pick<Entry, 'body' | 'grade' | 'note' | 'pictures'>): boolean =>
  !!(e.body || e.grade || e.note?.marked || e.pictures?.length);
