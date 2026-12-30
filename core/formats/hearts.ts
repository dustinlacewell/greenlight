/** vision/hearts.json: what the patron loves, newest last (docs/formats/hearts.md). Pure. */
import { Refused } from '../refused.ts';
import { unix } from './text.ts';

export interface HeartRow {
  file: string;
  /** of the file as it was when they loved it */
  hash: string;
  /** local time, as in the notes: 2026-12-27 04:14 */
  at: string;
  /** where its copy lies; a very large file has none */
  copy?: string;
}

const isRow = (r: any): r is HeartRow => [r?.file, r?.hash, r?.at].every((v) => typeof v === 'string') && ['string', 'undefined'].includes(typeof r.copy);

/** Refuses where the page is broken: nobody may write a new one over it. */
export function parseHearts(text: string): HeartRow[] {
  if (!text.trim()) return [];
  let rows: unknown;
  try { rows = JSON.parse(unix(text)); } catch { /* said below */ }
  if (!Array.isArray(rows) || !rows.every(isRow)) throw new Refused('the list of hearts is broken, so nothing was changed');
  return rows;
}
export const HEARTS = { parse: parseHearts, print: (rows: HeartRow[]): string => `${JSON.stringify(rows, null, 1)}\n` };

/** With a heart for this file as it is now: one for each `hash`. The one it has already stays as it is; of two files that are the same, the newer one keeps it. */
export const given = (rows: HeartRow[], row: HeartRow): HeartRow[] =>
  (rows.some((r) => r.file === row.file && r.hash === row.hash) ? rows : [...rows.filter((r) => r.hash !== row.hash), row]);

/** Without the heart of this file as it is now, or of this copy; where neither is found, without any heart of that file. */
export function taken(rows: HeartRow[], file: string, hash?: string): HeartRow[] {
  const isIt = (r: HeartRow) => r.copy === file || (r.file === file && r.hash === hash);
  return rows.some(isIt) ? rows.filter((r) => !isIt(r)) : rows.filter((r) => r.file !== file);
}
