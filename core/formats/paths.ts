/** Paths as they are written in the sentences and in what ffmpeg is asked. */
import { parse, sep } from 'node:path';

/** This system's separators, no `.` part, no doubled or trailing separator. `..` stays. */
export function tidy(path: string): string {
  const { root } = parse(path);
  const parts = path.slice(root.length).split(sep === '\\' ? /[\\/]+/ : /\/+/).filter((part) => part && part !== '.');
  return root.split('/').join(sep) + parts.join(sep) || '.';
}

export const under = (folder: string, name: string) => tidy(`${folder || '.'}/${name}`);

export const slashed = (path: string) => tidy(path).split(sep).join('/');
