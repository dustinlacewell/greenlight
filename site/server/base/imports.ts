/** What a source file imports, read from its text, and every file that runs because one file runs. */
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';

/** `to`: as it is written. `runs`: the other file is loaded for it; an `import type` is gone before anything runs. */
export interface Import { to: string; runs: boolean }

const bare = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const IMPORT = /(?:^|\n)\s*(?:import|export)\s+(type\s+)?(?:[^;'"]*?from\s+)?['"]([^'"]+)['"]|(typeof\s+)?\bimport\(\s*['"]([^'"]+)['"]/g;

/** Pure. */
export const importsOf = (text: string): Import[] =>
  [...bare(text).matchAll(IMPORT)].map(([, type, named, typeOf, asked]) => ({ to: named ?? asked, runs: !type && !typeOf }));

/** Pure. A file of ours by its path from the top; a package by its name. */
export const pathOf = (from: string, to: string): string => (to.startsWith('.') ? posix.join(posix.dirname(from), to) : to);

/** `first` and every file of ours it loads, however many steps away, as paths from `top`, in the order of the alphabet. */
export function loadedBy(top: string, first: string): string[] {
  const found = new Set<string>([first]);
  for (const file of found) {
    for (const { to, runs } of importsOf(readFileSync(join(top, file), 'utf8'))) if (runs && to.startsWith('.')) found.add(pathOf(file, to));
  }
  return [...found].sort();
}
