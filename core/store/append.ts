/** One line at the end of a page that many write at the same time. */
import { appendFileSync, closeSync, fstatSync, mkdirSync, openSync, readSync } from 'node:fs';
import { dirname } from 'node:path';

/** True where the page ends in the middle of a line. */
function isOpen(path: string): boolean {
  let file: number;
  try { file = openSync(path, 'r'); } catch { return false; }
  try {
    const { size } = fstatSync(file);
    const last = Buffer.alloc(1);
    return size > 0 && readSync(file, last, 0, 1, size - 1) === 1 && last[0] !== 10;
  } finally { closeSync(file); }
}

/**
 * Adds to the end of a page, whole, while others do the same. It is one write to a file opened only for appending: the
 * system itself finds the end, so that no line of another is lost (site/test/append.test.ts has eight programs write at once).
 */
export function appendLine(path: string, line: string): void {
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, `${isOpen(path) ? '\n' : ''}${line}\n`, { flag: 'a' });
}
