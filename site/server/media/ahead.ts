/** Which small pictures are made before anybody asks: those of the last two days that the pages are about to show. */
import { existsSync } from 'node:fs';
import { inside } from '../base/inside.ts';
import type { MediaKind } from '../../../core/formats/kinds.ts';
import type { State } from '../../shared/types.ts';
import { placeOf, type Small } from './small.ts';

interface File { path: string; kind: MediaKind; mtime: number }
export interface Want { path: string; mtime: number; small: Small }
export interface Ahead { full: string; out: string; mtime: number; small: Small }

const NEW = 48 * 3_600_000;
/** Younger ones may still be written. */
const SETTLED = 15_000;

/** What stands large on a page or on the phone's card: options, what waits for a word, the best of a shot, scene or element. */
function large(film: State): Set<string | undefined> {
  const scenes = film.sections.flatMap((s) => s.scenes);
  return new Set([
    ...film.choices.flatMap((c) => c.options.map((o) => o.media.path)), ...film.waiting.map((w) => w.file), ...film.asks.map((a) => a.picture?.path),
    ...scenes.map((c) => c.best?.path), ...scenes.flatMap((c) => c.shots.map((s) => s.best?.path)), ...film.elements.map((e) => e.best?.path),
  ]);
}

const LIST: Small[] = [{ width: 360 }];
const WHOLE: Record<'image' | 'video', Small[]> = {
  image: [{ width: 360 }, { width: 1280 }, { width: 780 }, { width: 160 }],
  video: [{ width: 360 }, { width: 1280 }, { which: 1 }, { width: 160 }],
};

/** `files`: what lies in the crew's folders, for the pages that show whole days. The newest first. Pure. */
export function wanted(film: State, files: readonly File[], now: number): Want[] {
  const scenes = film.sections.flatMap((s) => s.scenes);
  const all: File[] = [
    ...film.choices.flatMap((c) => c.options.map((o) => o.media)), ...scenes.flatMap((c) => [...c.shelf, ...c.shots.flatMap((s) => s.media)]), ...film.elements.flatMap((e) => e.media), ...files,
  ];
  const big = large(film);
  return [...new Map(all.map((f) => [f.path, f])).values()]
    .filter((f) => now - f.mtime < NEW && now - f.mtime > SETTLED)
    .sort((a, b) => b.mtime - a.mtime)
    .flatMap(({ path, kind, mtime }) => (kind === 'audio' ? [] : (big.has(path) ? WHOLE[kind] : LIST).map((small) => ({ path, mtime, small }))));
}

/** Those of them that are not made yet. One that stands is not looked for again. */
export function missing(root: string) {
  const stand = new Set<string>();
  return (wants: readonly Want[]): Ahead[] => wants.flatMap(({ path, mtime, small }) => {
    const name = `${path}|${mtime}|${JSON.stringify(small)}`;
    if (stand.has(name)) return [];
    const full = inside(root, path);
    if (!full) return [];
    try {
      const out = placeOf(root, full, small);
      if (!existsSync(out)) return [{ full, out, mtime, small }];
      stand.add(name);
    } catch { /* gone since */ }
    return [];
  });
}
