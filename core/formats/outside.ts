/** The files through which the site and a director from outside reach each other (docs/formats/outside.md). Pure. */
import { isGroup, jsonOf } from './json.ts';

/** Their names, from the folder of the site's director in the cache. */
export const OUTSIDE = {
  /** which account is in use; the site writes it */
  account: 'account.json',
  /** what waits for the one outside, a line each; the site adds to it */
  mail: 'outside/mail.jsonl',
  /** what the one outside said, a line each; the command adds to it */
  said: 'outside/said.jsonl',
  /** how far it is, and when it was last heard from; the command writes it */
  sign: 'outside/sign.json',
  /** its word, and the parts of the handover that lead to it; the command writes them */
  word: 'outside/word.json',
  parts: 'outside/handover.json',
  /** how far the site has read, and who works for the one outside; the site writes it */
  read: 'outside/read.json',
  /** when its bridge last asked for the notes themselves; the site writes it */
  asked: 'outside/asked.json',
  /** what it has to know, whole; the site writes it */
  handover: 'outside/handover.md',
} as const;

/** An agent somewhere else in the place of Claude Code. `journal`: the file in which its own program writes down each call. */
export interface Outside { name: string; journal?: string }
export function outsideOf(v: unknown): Outside | undefined {
  if (!isGroup(v) || typeof v.name !== 'string' || !v.name.trim()) return undefined;
  return { name: v.name, ...(typeof v.journal === 'string' && v.journal ? { journal: v.journal } : {}) };
}
/** Of the page that says which account is in use. */
export function outsideIn(account: string): Outside | undefined {
  const v = jsonOf(account);
  return isGroup(v) ? outsideOf(v.outside) : undefined;
}

/** `n` counts on for ever. `stop`: the person pressed Stop; it is said with the next answer of any call. */
export interface Mail extends From { n: number; at: number; words: string; stop?: true }
/** Whose words they are, what these point at, and the pictures that came with them, by their paths. All of it stands in the words, too. */
export interface From { by?: 'patron'; on?: { thing?: string; file?: string; second?: number }; pictures?: string[] }
/** `last`: its turn is over with it. */
export interface Spoken { id: string; at: number; words: string; last?: true }
/** All times in epoch milliseconds. */
export interface Sign {
  /** when it was last heard from; 0: never */
  at: number;
  /** the number of the last mail that was handed out, and of the last it named as received */
  out: number;
  got: number;
  /** it has nothing in hand: it waits for the next, or said its last words */
  idle: boolean;
  /** since when it asked and got nothing */
  quiet?: number;
  /** it was told to end its work until it is called again */
  sent?: true;
}
export interface Word { word: string; until: number }
/** `at`: so many bytes of what it said are read. `makers`: so many work for it now. */
export interface ReadSoFar { at: number; makers: number }

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** A line that is not whole is left out. */
const lines = <T>(text: string, one: (v: Record<string, unknown>) => T | undefined): T[] =>
  text.split('\n').flatMap((line) => { const v = line.trim() ? jsonOf(line) : undefined; const read = isGroup(v) ? one(v) : undefined; return read === undefined ? [] : [read]; });

export const mailIn = (text: string): Mail[] => lines(text, ({ n, at, words, stop, by, on, pictures }) =>
  (isNumber(n) && typeof words === 'string' ? { n, at: isNumber(at) ? at : 0, words, ...(stop === true ? { stop } : {}), ...(by === 'patron' ? { by } : {}), ...(isGroup(on) ? { on: on as From['on'] } : {}), ...(Array.isArray(pictures) ? { pictures: pictures.map(String) } : {}) } : undefined));
export const spokenIn = (text: string): Spoken[] => lines(text, ({ id, at, words, last }) =>
  (typeof words === 'string' ? { id: String(id), at: isNumber(at) ? at : 0, words, ...(last === true ? { last } : {}) } : undefined));

export const NO_SIGN: Sign = { at: 0, out: 0, got: 0, idle: true };
export function signIn(text: string): Sign {
  const v = jsonOf(text);
  if (!isGroup(v) || ![v.at, v.out, v.got].every(isNumber)) return NO_SIGN;
  return { at: v.at as number, out: v.out as number, got: v.got as number, idle: v.idle === true, ...(isNumber(v.quiet) ? { quiet: v.quiet } : {}), ...(v.sent === true ? { sent: true } : {}) };
}
export function wordIn(text: string): Word | undefined {
  const v = jsonOf(text);
  return isGroup(v) && typeof v.word === 'string' && v.word && isNumber(v.until) ? { word: v.word, until: v.until } : undefined;
}
export function askedIn(text: string): number {
  const v = jsonOf(text);
  return isGroup(v) && isNumber(v.at) ? v.at : 0;
}
export function readIn(text: string): ReadSoFar {
  const v = jsonOf(text);
  return isGroup(v) ? { at: isNumber(v.at) ? v.at : 0, makers: isNumber(v.makers) ? v.makers : 0 } : { at: 0, makers: 0 };
}
