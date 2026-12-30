/** Numbers and paths as they are written in the sentences and in what ffmpeg is asked. */
import { parse, sep } from 'node:path';

/** `digits` decimals. A number that lies exactly half way goes to the even one, where `toFixed` goes up. */
export function fixed(x: number, digits: number): string {
  const up = x.toFixed(digits);
  const beyond = x.toFixed(100).split('.')[1]?.slice(digits) ?? '';
  const last = Number(up.at(-1));
  return /^50*$/.test(beyond) && last % 2 ? up.slice(0, -1) + (last - 1) : up;
}

/** With its sign, also the plus. */
export const signed = (x: number, digits: number) => (x < 0 || Object.is(x, -0) ? '-' : '+') + fixed(Math.abs(x), digits);

/** Three figures at most, no idle noughts. */
export const figures = (x: number) => String(Number(fixed(x, Math.max(0, 2 - Math.floor(Math.log10(x))))));

/** This system's separators, no `.` part, no doubled or trailing separator. `..` stays. */
export function tidy(path: string): string {
  const { root } = parse(path);
  const parts = path.slice(root.length).split(sep === '\\' ? /[\\/]+/ : /\/+/).filter((part) => part && part !== '.');
  return root.split('/').join(sep) + parts.join(sep) || '.';
}

export const under = (folder: string, name: string) => tidy(`${folder || '.'}/${name}`);

export const slashed = (path: string) => tidy(path).split(sep).join('/');
