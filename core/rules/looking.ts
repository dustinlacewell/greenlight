/** What a machine can see in a film, from one number a picture: its mean light, 0 to 1. It knows nothing of beauty. Pure. */
import { fixed, rounded } from '../formats/numbers.ts';

/** under this nothing can be seen */
const DARK = .012;
/** the light of the whole picture jumps and stays */
const LEAP = .10;
/** how much brighter and darker again counts as a flash */
const FLASH = .10;
/** in any one second; more can hurt people with photosensitive epilepsy */
export const mostFlashes = 3;
const SHORTEST = .5;

const sum = (all: number[]) => all.reduce((a, b) => a + b, 0);

/** Stretches in which the picture is black, in seconds. */
export function darkSeconds(light: number[], fps: number): [from: number, to: number][] {
  const out: [number, number][] = [];
  let start = -1;
  for (const [i, v] of [...light, 1].entries()) {
    if (v < DARK && start < 0) start = i;
    if (v < DARK || start < 0) continue;
    if ((i - start) / fps >= SHORTEST) out.push([start / fps, i / fps]);
    start = -1;
  }
  return out;
}

/** Seconds at which the light changes in one step and stays there: a cut, or a fault of the air. */
export function leaps(light: number[], fps: number): number[] {
  const k = Math.max(2, rounded(fps / 4));
  const out: number[] = [];
  for (let i = k; i < light.length - k; i++) {
    const [before, after] = [light.slice(i - k, i), light.slice(i, i + k)];
    const gap = Math.abs(sum(after) / k - sum(before) / k);
    const drift = Math.max(Math.max(...before) - Math.min(...before), Math.max(...after) - Math.min(...after), .01);
    if (gap > LEAP && gap > 3 * drift) out.push(i / fps);
  }
  return out;
}

/** Every turn from brighter to darker or back that is large enough to count, by its picture. */
function swings(light: number[]): number[] {
  const out: number[] = [];
  let [low, high, way] = [light[0], light[0], 0];
  for (const [i, v] of light.entries()) {
    [low, high] = [Math.min(low, v), Math.max(high, v)];
    const turned = way >= 0 && high - v >= FLASH ? -1 : way <= 0 && v - low >= FLASH ? 1 : 0;
    if (!turned) continue;
    out.push(i);
    [way, low, high] = [turned, v, v];
  }
  return out;
}

/** The most flashes in any one second, and the second at which it begins. A flash is up and down again: two swings. */
export function flashes(light: number[], fps: number): [most: number, at: number] {
  const turns = swings(light);
  let [most, at] = [0, 0];
  for (const [k, i] of turns.entries()) {
    const n = Math.floor(turns.slice(k).filter((j) => j - i < fps).length / 2);
    if (n > most) [most, at] = [n, i / fps];
  }
  return [most, at];
}

const MOST = 6;
export const times = (seconds: number[]): string =>
  seconds.slice(0, MOST).map((s) => fixed(s, 1)).join(', ') + (seconds.length > MOST ? ` and ${seconds.length - MOST} more` : '');
