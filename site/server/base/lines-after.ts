/** A file to which others add lines: what was added since the last look. */
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';

/** Of more than this at once only the end is read. */
const MOST = 4_000_000;
/** The whole lines behind `from`, and where they end. `anew`: the file is shorter now, so it was cut or begun again, and is read from its top. */
export function linesAfter(path: string, from: number): { text: string; at: number; anew?: true } {
  let file: number;
  try { file = openSync(path, 'r'); } catch { return { text: '', at: 0 }; }
  try {
    const { size } = fstatSync(file);
    const anew = size < from;
    const first = anew ? 0 : from;
    const start = Math.max(first, size - MOST);
    const piece = Buffer.alloc(size - start);
    const read = piece.subarray(0, readSync(file, piece, 0, piece.length, start));
    const end = read.lastIndexOf(10) + 1;
    // Cut into somewhere, the first line is half a line.
    const begin = start > first ? read.indexOf(10) + 1 : 0;
    return { text: read.toString('utf8', begin, end), at: start + end, ...(anew ? { anew } : {}) };
  } finally { closeSync(file); }
}
