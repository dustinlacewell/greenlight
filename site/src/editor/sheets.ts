/**
 * What the page holds of each film beside the film itself: one small picture, the sheet of its small frames, how loud it
 * is, and its colour. Each is asked for once, what is in sight first.
 */
import type { ScrubSheet } from '../../shared/scrub.ts';
import { scrubCell } from '../../shared/scrub.ts';
import type { Media } from '../../shared/types.ts';
import { thumbUrl } from '../api.ts';
import { row } from './row.ts';
import { toneOf } from './tone.ts';

export interface Sheet { grid: ScrubSheet; picture: HTMLImageElement; url: string }
/** how much it is wanted: under the pointer, in sight on the line, somewhere on the line */
export const RANK = { hand: 0, sight: 1, later: 2 } as const;
type Rank = (typeof RANK)[keyof typeof RANK];

const FACE = 480;
const keyOf = (m: Media) => `${m.path}@${m.mtime}`;
const of = (path: string) => `p=${encodeURIComponent(path)}`;
export const faceUrl = (m: Media): string => thumbUrl(m.path, m.mtime, FACE);

const [faces, sheets, waves, tones] = [new Map<string, HTMLImageElement>(), new Map<string, Sheet>(), new Map<string, number[]>(), new Map<string, string>()];
const [small, large, loud] = [row(6), row(3), row(2)];
const listeners = new Set<() => void>();
/** Told each time something has come. */
export const onSheets = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
const came = () => { for (const f of listeners) f(); };

async function picture(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}
async function told<T>(url: string): Promise<T> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(String(answer.status));
  return (await answer.json()) as T;
}
function weigh(m: Media, image: HTMLImageElement): void {
  const pen = Object.assign(document.createElement('canvas'), { width: 24, height: 16 }).getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(image, 0, 0, 24, 16);
  const tone = toneOf(pen.getImageData(0, 0, 24, 16).data);
  if (tone) tones.set(keyOf(m), tone);
}

export function wantFace(m: Media, rank: Rank): void {
  small.want(keyOf(m), rank, async () => {
    const image = await picture(faceUrl(m));
    faces.set(keyOf(m), image);
    if (!tones.has(keyOf(m))) weigh(m, image);
    came();
  });
}
export function wantSheet(m: Media, rank: Rank): void {
  large.want(keyOf(m), rank, async () => {
    const url = `/api/scrub-sheet?${of(m.path)}&v=${m.mtime}`;
    const [grid, image] = await Promise.all([told<ScrubSheet>(`/api/scrub?${of(m.path)}`), picture(url)]);
    sheets.set(keyOf(m), { grid, picture: image, url });
    weigh(m, image);
    came();
  });
}
export function wantWave(m: Media, rank: Rank): void {
  loud.want(keyOf(m), rank, async () => {
    waves.set(keyOf(m), await told<number[]>(`/api/loudness?${of(m.path)}&v=${m.mtime}`));
    came();
  });
}

export const faceOf = (m: Media) => faces.get(keyOf(m));
export const sheetOf = (m: Media) => sheets.get(keyOf(m));
export const waveOf = (m: Media) => waves.get(keyOf(m)) ?? [];
export const toneOfFilm = (m?: Media) => (m ? tones.get(keyOf(m)) : undefined);

/** Where on the sheet the frame of a second lies, in its dots. */
export function cellOf({ grid }: Sheet, second: number): { x: number; y: number; w: number; h: number } {
  const { column, row } = scrubCell(grid, second);
  return { x: column * grid.width, y: row * grid.height, w: grid.width, h: grid.height };
}
