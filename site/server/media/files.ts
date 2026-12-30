import { readdirSync, statSync, type Dirent } from 'node:fs';
import { join } from 'node:path';
import { kindOf } from '../../../core/formats/kinds.ts';

export interface Found { path: string; mtime: number; size: number }
const SKIP = /^(\.|__pycache__$|tmp$|node_modules$|frames?$)/;
const NUMBERED = /\d{3,}\.[a-z]+$/i;
/** Numbered frames of a film are not pictures of a shot. A film may well end in a number: its width. */
const isFrame = (name: string): boolean => NUMBERED.test(name) && kindOf(name) !== 'video';

const entries = (dir: string): Dirent[] => {
  try { return readdirSync(dir, { withFileTypes: true }); } catch { return []; }
};
const found = (root: string, path: string): Found[] => {
  try {
    const s = statSync(join(root, path));
    return [{ path, mtime: Math.round(s.mtimeMs), size: s.size }];
  } catch { return []; }
};
const glob = (pattern: string) => new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`, 'i');

function walk(root: string, rel: string, depth: number, want: (name: string) => boolean, out: Found[]): void {
  for (const e of entries(join(root, rel))) {
    const child = `${rel}/${e.name}`;
    if (e.isDirectory()) {
      if (depth > 0 && !SKIP.test(e.name)) walk(root, child, depth - 1, want, out);
    } else if (want(e.name)) out.push(...found(root, child));
  }
}

/** A place in timeline.json is a folder, a file, or a name with "*" in its last part. Returns the files wanted. */
export function expand(root: string, where: string, want: (name: string) => boolean): Found[] {
  const place = where.replace(/\/+$/, '');
  if (place.includes('..') || /^([/\\]|[a-z]:)/i.test(place)) return [];
  const keep = (name: string) => want(name) && !isFrame(name);
  const out: Found[] = [];
  if (place.includes('*')) {
    const cut = place.lastIndexOf('/');
    const [parent, last] = [place.slice(0, cut), glob(place.slice(cut + 1))];
    for (const e of entries(join(root, parent))) {
      if (!last.test(e.name)) continue;
      if (e.isDirectory()) walk(root, `${parent}/${e.name}`, 3, keep, out);
      else if (keep(e.name)) out.push(...found(root, `${parent}/${e.name}`));
    }
    return out;
  }
  try {
    if (statSync(join(root, place)).isDirectory()) walk(root, place, 3, keep, out);
    else if (want(place)) out.push(...found(root, place));
  } catch { /* not there yet: an empty place is normal */ }
  return out;
}
