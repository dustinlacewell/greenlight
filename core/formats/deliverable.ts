/** `room/deliverable.jsonl`: what a place was called together for and who came, slept, woke and left (docs/formats/deliverables.md). One event a line, only ever added to. Pure. */
import { unix } from './text.ts';

/** How far the pages of the room are read, in bytes. */
export interface Marks { talk: number; feed: number }

/** Why somebody is started: the first time, by the owner or the director, by name, by all else that went on, or once more after it broke off. */
export type Why = 'ordered' | 'lead' | 'called' | 'news' | 'again';
/** `cut`: the program itself was ended beneath it */
export type How = 'rests' | 'broke' | 'cut';
/** `first`: what it had read before its first step. `read` and `written`: of the whole turn. */
export interface Tokens { first: number; read: number; written: number }

export type Event = { at: string } & (
  | { is: 'ordered'; by: string; words: string; departments: string[]; jobs: Record<string, string>; /** the end of the room's pages behind these words */ from: Marks }
  | { is: 'briefed'; department: string; file: string; read?: number; written?: number; failed?: string }
  /** `to`: what it is handed with its first words. `fresh`: one that knows nothing of what was before */
  | { is: 'starts'; department: string; why: Why; to: Marks; fresh?: boolean }
  | { is: 'session'; department: string; session: string }
  /** handed over while it works. `why`: it lay still, waiting for a program of its own, and was woken by it */
  | { is: 'heard'; department: string; to: Marks; why?: Why }
  | { is: 'ends'; department: string; how: How; tokens?: Tokens; words?: string; trouble?: string; /** not before then, in epoch ms: the plan is used up, or there is no line */ until?: number; /** its memory is not there any more */ lost?: boolean }
  | { is: 'paused'; by: string; why: string }
  | { is: 'goes on'; by: string }
  | { is: 'finished'; by: string; words?: string }
  /** so many wakes without a word of the owner or the director */
  | { is: 'limit'; wakes: number }
  /** a study or an element that was begun for this place, and the other direction */
  | { is: 'linked'; place: string; by: string }
  | { is: 'made for'; place: string; by: string }
  /** what was posted at a linked place, up to this byte of its feed, stands in this room */
  | { is: 'brought'; place: string; to: number }
);

type Kind = Event['is'];
/** What an event must have, or it is passed over. */
const NEEDS: Record<Kind, readonly string[]> = {
  ordered: ['by', 'words', 'departments', 'jobs', 'from'], briefed: ['department', 'file'], starts: ['department', 'why', 'to'], session: ['department', 'session'],
  heard: ['department', 'to'], ends: ['department', 'how'], paused: ['by', 'why'], 'goes on': ['by'], finished: ['by'], limit: ['wakes'],
  linked: ['place', 'by'], 'made for': ['place', 'by'], brought: ['place', 'to'],
};

export const eventLine = (e: Event): string => JSON.stringify(e);

/** A broken line, or an event of a later version, is passed over. */
export const events = (page: string): Event[] => unix(page).split('\n').flatMap((line) => {
  try {
    const e = JSON.parse(line) as Record<string, unknown> | null;
    const needs = NEEDS[e?.['is'] as Kind];
    return needs && typeof e!['at'] === 'string' && needs.every((key) => e![key] !== undefined) ? [e as unknown as Event] : [];
  } catch { return []; }
});
