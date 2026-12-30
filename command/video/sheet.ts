/** Contact sheets: many moments of a film in one picture, and its sound in words. */
import { mkdirSync, readdirSync } from 'node:fs';

import { facts, ffmpeg, raw } from './ffmpeg.ts';
import { type Run } from '../programs.ts';
import { Refused } from '../../core/refused.ts';
import { fixed } from '../../core/formats/numbers.ts';
import { slashed, under } from '../../core/formats/paths.ts';

const ACROSS = 4, DOWN = 3;
const RATE = 8, WIDE = 24, HIGH = 10; // the small grey film in which changes are looked for
const HZ = 12000, STEP = 0.05;
const SIX = 'scale=960:-2,format=yuvj420p,tile=2x3:padding=6';
const HEARD_THROUGH = ['anull', 'lowpass=300,lowpass=300', 'highpass=2000,highpass=2000']; // whole, low, high

/** The rules of which moments to show and how a time is written, handed in by the caller. */
export type Choosing = {
  pick(pictures: Uint8Array[], most: number, wide: number): number[];
  clock(seconds: number): string;
};
/** The rule that puts three lists of loudness into words, handed in by the caller. */
export type InWords = (whole: number[], low: number[], high: number[], step: number) => string[];
export type Sheet = [file: string, holds: string];

export const greyArgs = () => ['-an', '-vf', `fps=${RATE},scale=${WIDE}:${HIGH}:flags=area,format=gray`, '-f', 'rawvideo'];

export const sheetsArgs = (film: string, chosen: number[], folder: string) => [
  '-i', film, '-vf',
  `fps=${RATE},select='${chosen.map((k) => `eq(n\\,${k})`).join('+')}',scale=480:-2,format=yuvj420p,tile=${ACROSS}x${DOWN}:padding=6`,
  '-fps_mode', 'vfr', `${slashed(folder)}/%d.jpg`];

/** Twelve moments a sheet, in order, no name anywhere. Where much happens there are more of them. */
export function sheetsOf(run: Run, rules: Choosing, film: string, folder: string, sheets?: number): Sheet[] {
  const seconds = lengthOf(run, film);
  const cells = ACROSS * DOWN;
  const pictures = cut(raw(run, film, greyArgs()), WIDE * HIGH);
  const chosen = pictures.length > 1 ? rules.pick(pictures, (sheets || howMany(seconds)) * cells, WIDE) : [0];
  mkdirSync(folder, { recursive: true });
  ffmpeg(run, sheetsArgs(film, chosen, folder));
  return jpgs(folder)
    .sort((a, b) => Number(a.slice(0, -4)) - Number(b.slice(0, -4)))
    .map((name, k) => [under(folder, name), 'at ' + chosen.slice(k * cells, (k + 1) * cells).map((at) => rules.clock(at / RATE)).join(', ')]);
}

export const wholeArgs = (film: string, seconds: number, folder: string) =>
  ['-i', film, '-vf', `fps=${fixed(12 / seconds, 6)}:round=up,${SIX}`, '-frames:v', '2', `${slashed(folder)}/%d.jpg`];

export const stepsArgs = (film: string, seconds: number, out: string) =>
  ['-ss', fixed(seconds * 0.38, 3), '-i', film, '-vf', `fps=4,${SIX}`, '-frames:v', '1', out];

/** Twelve moments on two sheets, large enough to see what things are made of, and one of quick steps. */
export function largeMoments(run: Run, film: string, folder: string): Sheet[] {
  const seconds = lengthOf(run, film);
  ffmpeg(run, wholeArgs(film, seconds, folder));
  const steps = under(folder, 'steps.jpg');
  ffmpeg(run, stepsArgs(film, seconds, steps));
  const whole = jpgs(folder).filter((name) => /^[12]\.jpg$/.test(name)).sort()
    .map((name): Sheet => [under(folder, name), 'six moments, left to right, then the next row']);
  return [...whole, [steps, 'six pictures, a quarter of a second apart: for what has to do with movement']];
}

export const howMany = (seconds: number) => Math.min(10, seconds <= 20 ? 3 : 3 + Math.ceil((seconds - 20) / 12));

/** The sound in words, one line for each stretch. */
export function soundOf(run: Run, inWords: InWords, film: string): string[] {
  if (!facts(run, film).sound) return ['No sound.'];
  const [whole = [], low = [], high = []] = HEARD_THROUGH.map((only) => levels(run, film, only));
  return inWords(whole, low, high, STEP);
}

export const levelsArgs = (only: string) => ['-vn', '-ac', '1', '-af', only, '-ar', String(HZ), '-f', 's16le'];

/** Loudness in dB, one number every twentieth of a second, of samples of 16 bits, the low byte first. */
export function levelsOf(data: Uint8Array): number[] {
  const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  const span = Math.trunc(HZ * STEP);
  return cut(bytes, span * 2).map((stretch) => {
    let sum = 0;
    for (let k = 0; k < stretch.length; k += 2) sum += stretch.readInt16LE(k) ** 2;
    return 10 * Math.log10(sum / span / 32768 ** 2 + 1e-9);
  });
}

export const levels = (run: Run, film: string, only: string) => levelsOf(raw(run, film, levelsArgs(only)));

export const sheetArgs = (film: string, seconds: number, out: string, moments: number) => [
  '-i', film, '-vf',
  `fps=${fixed(moments / seconds, 6)}:round=up,scale=480:-2,format=yuvj420p,tile=${ACROSS}x${Math.ceil(moments / ACROSS)}:padding=6`,
  '-frames:v', '1', out];

/** One picture of the whole film. */
export function sheet(run: Run, film: string, out: string, moments = 12): string {
  const { seconds } = facts(run, film);
  ffmpeg(run, sheetArgs(film, seconds, out, moments));
  return `${out}: ${moments} moments, one every ${fixed(seconds / moments, 2)} seconds, left to right`;
}

function lengthOf(run: Run, film: string): number {
  const { seconds } = facts(run, film);
  if (!seconds) throw new Refused(`${film}: this has no length, so it is no film.`);
  return seconds;
}

/** The whole pieces of `size` bytes; a rest at the end is dropped. */
const cut = <Bytes extends Uint8Array>(bytes: Bytes, size: number) =>
  Array.from({ length: Math.floor(bytes.length / size) }, (_, k) => bytes.subarray(k * size, (k + 1) * size) as Bytes);

const jpgs = (folder: string) => readdirSync(folder).filter((name) => name.endsWith('.jpg'));
