/** A sound in plain words, with times, for somebody who cannot hear it: how loud, how high, and where it strikes. Pure. */
import { fixed, rounded } from '../formats/numbers.ts';

const LOUDNESS: [below: number, word: string][] = [[-58, 'silence'], [-44, 'very quiet'], [-32, 'quiet'], [-20, 'middling loud'], [Infinity, 'loud']];
/** dB above the last third of a second; quieter ones than HEARD are not counted */
const BLOW = 9;
const HEARD = -34;
const MANY = 14;

/** 1:04.5 */
export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${fixed(seconds % 60, 1).padStart(4, '0')}`;

/** `low` and `high`: the loudness of what lies under 300 Hz and above 2000 Hz. */
function how(level: number, low: number, high: number): string {
  const loud = LOUDNESS.find(([below]) => level < below)![1];
  if (loud === 'silence') return loud;
  return loud + (low > level - 3 ? ', deep' : high > level - 3 ? ', high, like hiss' : ', middle pitch');
}

/** Three lists of loudness in dB, one number every `step` seconds. */
export function inWords(whole: number[], low: number[], high: number[], step: number): string[] {
  if (whole.every((level) => level < -60)) return ['No sound.'];
  const span = Math.max(1, rounded(Math.max(.5, whole.length * step / 24) / step));
  const parts: { from: number; to: number; said: string }[] = [];
  for (let k = 0; k < whole.length; k += span) {
    const [a, b, c] = [whole, low, high].map((levels) => mean(levels.slice(k, k + span)));
    const said = how(a, b, c);
    const to = Math.min(whole.length, k + span);
    if (parts.at(-1)?.said === said) parts.at(-1)!.to = to;
    else parts.push({ from: k, to, said });
  }
  return [...parts.map((p) => `${clock(p.from * step)} to ${clock(p.to * step)}: ${p.said}`), ...blows(whole, step)];
}

function blows(whole: number[], step: number): string[] {
  const back = Math.max(1, rounded(.3 / step));
  const found: number[] = [];
  for (let k = back; k < whole.length; k++) {
    const before = whole.slice(k - back, k).reduce((a, b) => a + b, 0) / back;
    if (whole[k] > HEARD && whole[k] - before > BLOW && (!found.length || k * step - found.at(-1)! > .4)) found.push(k * step);
  }
  if (found.length > MANY) return [`${found.length} sudden blows between ${clock(found[0])} and ${clock(found.at(-1)!)}`];
  return found.length ? [`sudden blows at ${found.map(clock).join(', ')}`] : [];
}

/** Of the power, not of the decibels. */
const mean = (levels: number[]): number => 10 * Math.log10(levels.reduce((all, x) => all + 10 ** (x / 10), 0) / levels.length + 1e-12);
