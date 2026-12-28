/** vision/hearts.json: what the patron loves, newest last. Pure. */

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

/** Throws where the page is broken: nobody may write a new one over it. */
export function parseHearts(text: string): HeartRow[] {
  if (!text.trim()) return [];
  const rows = JSON.parse(text);
  if (!Array.isArray(rows) || !rows.every(isRow)) throw new Error('hearts.json is not a list of hearts');
  return rows;
}

/** With a heart for this file as it is now. The one it has already stays as it is. */
export const given = (rows: HeartRow[], row: HeartRow): HeartRow[] =>
  (rows.some((r) => r.file === row.file && r.hash === row.hash) ? rows : [...rows, row]);

/** Without the heart of this file as it is now, or of this copy; where neither is found, without any heart of that file. */
export function taken(rows: HeartRow[], file: string, hash?: string): HeartRow[] {
  const isIt = (r: HeartRow) => r.copy === file || (r.file === file && r.hash === hash);
  return rows.some(isIt) ? rows.filter((r) => !isIt(r)) : rows.filter((r) => r.file !== file);
}
