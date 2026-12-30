/** What lies on the disk: read, listed, marked and copied. A page that is not there is an empty text. */
import { createHash } from 'node:crypto';
import { closeSync, copyFileSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, rmSync, statSync, type Stats } from 'node:fs';
import { dirname, join } from 'node:path';
import { threadId } from 'node:worker_threads';
import { byPath, unix } from '../formats/text.ts';
import { patiently } from './whole.ts';

const GONE = ['ENOENT', 'ENOTDIR'];
const isGone = (e: unknown): boolean => GONE.includes((e as NodeJS.ErrnoException).code ?? '');

const statOf = (path: string): Stats | undefined => {
  try { return statSync(path); } catch (e) { if (isGone(e)) return undefined; throw e; }
};
export const isFile = (path: string): boolean => !!statOf(path)?.isFile();
export const isFolder = (path: string): boolean => !!statOf(path)?.isDirectory();
/** Seconds since 1970, with their parts; 0 where nothing lies there. */
export const mtime = (path: string): number => (statOf(path)?.mtimeMs ?? 0) / 1000;
export const sizeOf = (path: string): number => statOf(path)?.size ?? 0;

/** The page as text, with plain line ends. A folder, too, has none. A file that is there and can't be read is told as a fault. */
export function read(path: string): string {
  if (isFolder(path)) return '';
  try { return unix(patiently(() => readFileSync(path, 'utf8'))); } catch (e) { if (isGone(e)) return ''; throw e; }
}

/** `*` is the whole name of one folder, `*.md` all files of that ending, any other part stands for itself. The paths below `folder`, with slashes, in the order of files. */
export function matching(folder: string, form: string): string[] {
  const walk = (at: string, [part, ...rest]: string[]): string[] => {
    if (!part.includes('*')) return !rest.length ? (statOf(join(folder, at, part)) ? [at + part] : []) : walk(`${at}${part}/`, rest);
    const end = part.slice(1).toLowerCase();
    const names = namesIn(join(folder, at)).filter((name) => name.toLowerCase().endsWith(end));
    return rest.length ? names.flatMap((name) => walk(`${at}${name}/`, rest)) : names.map((name) => at + name);
  };
  return walk('', form.split('/')).sort(byPath);
}
/** Everything that lies in it, by name. Nothing where there is no such folder. */
export function namesIn(folder: string): string[] {
  try { return readdirSync(folder); } catch (e) { if (isGone(e)) return []; throw e; }
}
/** Every file below a folder, however deep, in the order of files. `enter`: false leaves out a folder with all it holds. */
export function filesBelow(folder: string, enter: (path: string) => boolean = () => true): string[] {
  const walk = (at: string): string[] => {
    let held;
    try { held = readdirSync(join(folder, at), { withFileTypes: true }); } catch (e) { if (isGone(e)) return []; throw e; }
    return held.flatMap((one) => (one.isDirectory() ? (enter(at + one.name) ? walk(`${at}${one.name}/`) : []) : one.isFile() || isFile(join(folder, at, one.name)) ? [at + one.name] : []));
  };
  return walk('').sort(byPath);
}

const PART = 1 << 20;
/** The first 12 signs of the SHA-1 of the file's bytes: the same thing has the same mark, wherever it lies. */
export function markOf(path: string): string {
  const [sum, part, file] = [createHash('sha1'), Buffer.alloc(PART), openSync(path, 'r')];
  try {
    for (let n = readSync(file, part); n > 0; n = readSync(file, part)) sum.update(part.subarray(0, n));
  } finally { closeSync(file); }
  return sum.digest('hex').slice(0, 12);
}
/** Like `markOf`, but a text keeps its mark when its line ends change: git does that to files on its own. */
export function markOfWords(path: string): string {
  const data = readFileSync(path);
  if (data.subarray(0, 8000).includes(0)) return markOf(path);
  return createHash('sha1').update(data.toString('latin1').replaceAll('\r\n', '\n'), 'latin1').digest('hex').slice(0, 12);
}

/** A file as it is, whole or not at all. */
export function copyWhole(source: string, path: string): void {
  mkdirSync(dirname(path), { recursive: true });
  const half = `${path}.${process.pid}.${threadId}.half`;
  try {
    copyFileSync(source, half);
    patiently(() => renameSync(half, path));
  } finally { rmSync(half, { force: true }); }
}
