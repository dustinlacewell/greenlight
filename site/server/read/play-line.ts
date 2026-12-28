/**
 * The line of drafts of a shot, first to last: which files belong to it, and which of them are left out when there are
 * too many. By file time: a draft that was written over is gone.
 */
import { expand } from '../media/files.ts';
import { kindOf } from '../media/kinds.ts';
import { size } from './made-disk.ts';
import type { Sent } from './sent.ts';
import type { RawShot } from './timeline.ts';

export interface PlayFile { path: string; mtime: number; film?: boolean }

/** What a folder holds beside drafts: pictures of sounds, and pictures made to check a number. */
const ASIDE = /(^|\/)(sounds?|checks?|dbg|old|tmp|cache|refs?|search|work)\//i;
/** A picture narrower than this can't stand at full size. */
const NARROW = 600;
const ASIDE_FILE = /(^|[-_])(dbg|check|log|mask|depth|plot|graph|compare)[-_.\d]/i;

const isDraft = (name: string) => ['image', 'video'].includes(kindOf(name) ?? '') && !ASIDE_FILE.test(name);
const filesOf = (root: string, where: string[]): PlayFile[] => where.flatMap((w) => expand(root, w, isDraft))
  .filter((f) => !ASIDE.test(f.path) && (kindOf(f.path) === 'video' || (size(root, f.path)?.w ?? NARROW) >= NARROW))
  .map(({ path, mtime }) => ({ path, mtime, ...(kindOf(path) === 'video' ? { film: true } : {}) }));

/** Every draft there is, oldest first. */
export const lineOf = (root: string, shot: RawShot): PlayFile[] =>
  [...new Map(filesOf(root, shot.where).map((f) => [f.path, f])).values()].sort((a, b) => a.mtime - b.mtime || a.path.localeCompare(b.path));

/** Films shown at one moment were made side by side: the one they spoke about is the one that led on, so it comes last of them. */
export function chosenLast<T extends PlayFile>(all: T[], spoken: (f: T) => boolean, sent: Sent[]): T[] {
  let out = all;
  for (const ts of new Set(sent.map((s) => s.ts))) {
    const together = out.filter((f) => sent.some((s) => s.ts === ts && s.file === f.path));
    const [chosen, ...more] = together.filter(spoken);
    const last = together.at(-1);
    if (!chosen || more.length || chosen === last) continue;
    out = out.filter((f) => f !== chosen).flatMap((f) => (f === last ? [f, chosen] : [f]));
  }
  return out;
}

const stem = (path: string) => path.replace(/\.\w+$/, '').replace(/[\d_-]+[a-z]?$/i, '');

/** At most `most`: of two neighbours most alike in name and hour the older one goes, a film last. Never the first, the last, or one of `kept`. */
export function thin<T extends PlayFile>(all: T[], most: number, kept: (f: T) => boolean): T[] {
  const left = [...all];
  while (left.length > most) {
    let least = -1;
    let how = Infinity;
    for (let i = 1; i < left.length - 1; i++) {
      if (kept(left[i])) continue;
      const next = left[i + 1];
      const apart = (next.mtime - left[i].mtime + 1000) * (stem(next.path) === stem(left[i].path) ? 0.15 : 1) * (left[i].film ? 4 : 1);
      if (apart < how) [how, least] = [apart, i];
    }
    if (least < 0) break;
    left.splice(least, 1);
  }
  return left;
}
