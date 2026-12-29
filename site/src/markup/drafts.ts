/**
 * What was drawn on a frame or a picture, and its words, before it is sent. It is in the phone's storage from the first line on, so
 * that a page that is left, closed or loaded anew offers it again; also what Undo takes back comes here.
 */
import { useSyncExternalStore } from 'react';
import { linesOf, type Drawing } from '../../shared/strokes.ts';

/** `second`: none on a picture; `shape`: a picture's height over its width. */
export interface Draft { id: string; file: string; second?: number; shape?: number; drawing: Drawing; words: string; pictures?: string[] }

/** Its pictures lie under this name. */
export const markKey = (id: string) => `mark:${id}`;

const KEY = 'greenlight.frames';
const MOST = 30;
/** less than half a frame of any film here */
const SAME = 0.02;

/** Nothing on it: nothing to keep. A drawing that was cleared can still be brought back. Pure. */
export const isEmpty = (d: Draft): boolean => !d.drawing.length && !d.words.trim() && !d.pictures?.length;
/** The newest last. Pure. */
export const withDraft = (all: Draft[], draft: Draft): Draft[] =>
  [...all.filter((d) => d.id !== draft.id), ...(isEmpty(draft) ? [] : [draft])].slice(-MOST);

/** Storage that is full or shut off must not stop a finger: then it is held in the page. */
let own: Draft[] | undefined;
const all = (): Draft[] => {
  if (!own) try { own = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Draft[]; } catch { own = []; }
  return own;
};
const listeners = new Set<() => void>();
function put(next: Draft[]): void {
  own = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* kept in the page */ }
  for (const f of listeners) f();
}

export const keepDraft = (draft: Draft): void => put(withDraft(all(), draft));
export const dropDraft = (id: string): void => put(all().filter((d) => d.id !== id));
/** Whether a draft is on this second of its film; without one, on the picture. Pure. */
export const isAt = (d: Draft, second?: number): boolean =>
  (d.second === undefined || second === undefined ? d.second === second : Math.abs(d.second - second) < SAME);
export const draftAt = (file: string, second?: number): Draft | undefined => all().findLast((d) => d.file === file && isAt(d, second));
/** The unfinished one on a picture that has something to send; none for a film. */
const ready = (d: Draft) => d.second === undefined && (linesOf(d.drawing).length > 0 || !!d.words.trim() || !!d.pictures?.length);
export const draftOn = (picture: string): Draft | undefined => all().findLast((d) => d.file === picture && ready(d));
/** The one on a frame of a film that has lines. */
export const frameOn = (film: string): Draft | undefined => all().findLast((d) => d.file === film && d.second !== undefined && linesOf(d.drawing).length > 0);

const listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
/** The newest unfinished one on this film. */
export const unfinishedOn = (file: string): Draft | undefined => all().findLast((d) => d.file === file);
export const useUnfinished = (file: string): Draft | undefined => useSyncExternalStore(listen, () => unfinishedOn(file));
/** How many of these pictures have one that would go with their card. */
export const useDrawnOn = (files: string[]): number =>
  useSyncExternalStore(listen, () => files.filter((file) => draftOn(file)).length);
/** How many of these films have a frame that was drawn on. */
export const useFramesOn = (files: string[]): number =>
  useSyncExternalStore(listen, () => files.filter((file) => frameOn(file)).length);
