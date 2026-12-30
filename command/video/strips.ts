/** A film cut into its scenes, with a strip of close moments for each: for studying how a film is made. */
import { mkdirSync } from 'node:fs';

import { facts, ffmpeg } from './ffmpeg.ts';
import { type Run } from '../programs.ts';
import { fixed } from '../../core/formats/numbers.ts';
import { under } from '../../core/formats/paths.ts';

export type Scene = [from: number, to: number];

export const cutsArgs = (film: string, level: number) =>
  ['-i', film, '-an', '-vf', `scale=320:-2,select='gt(scene,${level})',showinfo`, '-f', 'null', '-'];

export function cuts(run: Run, film: string, level: number): number[] {
  const { err } = ffmpeg(run, cutsArgs(film, level));
  return [...err.matchAll(/pts_time:([\d.]+)/g)].map((found) => Number(found[1]));
}

/** The stretches between the cuts; crumbs join the scene before them. */
export function scenes(marks: number[], seconds: number, shortest = 0.2): Scene[] {
  const edges = [0];
  for (const mark of [...marks].sort((a, b) => a - b))
    if (mark - edges.at(-1)! >= shortest && seconds - mark >= shortest) edges.push(mark);
  return edges.map((from, k) => [from, edges[k + 1] ?? seconds]);
}

export const stripName = ([from, to]: Scene) => `${fixed(from, 2).padStart(7, '0')}-${fixed(to, 2).padStart(7, '0')}.jpg`;

export const stripArgs = (film: string, [from, to]: Scene, out: string, moments: number) => [
  '-ss', fixed(from, 3), '-t', fixed(to - from, 3), '-i', film, '-an', '-vf',
  `fps=${fixed(moments / (to - from), 4)}:round=up,scale=400:-2,format=yuvj420p,tile=4x${Math.ceil(moments / 4)}:padding=4`,
  '-frames:v', '1', '-update', '1', out];

/** Each strip is handed over as soon as it is made. */
export function* strips(run: Run, film: string, folder: string, level = 0.35, moments = 8): Generator<[from: number, to: number, out: string]> {
  mkdirSync(folder, { recursive: true });
  for (const scene of scenes(cuts(run, film, level), facts(run, film).seconds)) {
    const out = under(folder, stripName(scene));
    ffmpeg(run, stripArgs(film, scene, out, moments));
    yield [...scene, out];
  }
}
