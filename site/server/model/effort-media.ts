/** Which files of a folder are things to look at: pictures, films and sounds, without the numbered frames of a film. Pure. */
import type { Shot } from '../../shared/effort.ts';
import { kindOf } from '../../../core/formats/kinds.ts';

export interface Lying { folder: string; files: { name: string; mtime: number; size: number }[] }

/** Folders that hold the frames of a film and not a thing to look at. */
const PARTS = /(^|\/)([\w.]+[-_.])?(frames?|parts?|cache|f\d+)([-_.][^/]*)?(\/|$)/i;
/** Folders a maker works in: what lies there is a try, and not what came of it. */
const WORKING = /\/([\w.]+[-_.])?(work|tmp)([-_.][^/]*)?\//i;
export const inWork = (path: string): boolean => WORKING.test(path);
/** Copies of what was there before something new was laid over it. */
export const isEarlier = (path: string): boolean => /\/(earlier|old|before)\//.test(path);
const MANY = 9;
/** "0001.png" and "trip-0412.png" are one of many; "a-1920.png" stands alone and is a picture. Six digits are an hour or a size, and no frame. */
const series = (name: string): string | undefined => {
  const m = /^(|.*?\D)\d{3,5}(\.\w+)$/.exec(name);
  return m ? `${m[1]}#${m[2]}` : undefined;
};

export function lookable(all: Lying[]): Shot[] {
  const out: Shot[] = [];
  for (const { folder, files } of all) {
    if (PARTS.test(folder)) continue;
    const count = new Map<string, number>();
    for (const f of files) { const s = series(f.name); if (s) count.set(s, (count.get(s) ?? 0) + 1); }
    for (const f of files) {
      const kind = kindOf(f.name);
      if (!kind || !f.size || (count.get(series(f.name) ?? '') ?? 0) >= MANY) continue;
      out.push({ path: `${folder}/${f.name}`, mtime: f.mtime, kind });
    }
  }
  return out.sort((a, b) => b.mtime - a.mtime);
}
