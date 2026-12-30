/** How long a handover may be, and where a text that is too long for it is cut. Pure. */
import { strip } from '../formats/text.ts';

/** signs handed to a maker who calls one department, and for each department more; with the line above them, 38,000 */
const [ROOM, EACH_MORE] = [37_700, 8_000];
export const roomFor = (departments: number): number => ROOM + EACH_MORE * Math.max(0, departments - 1);

/** One part of a handover. Without `cut` it stays whole. `weight`: its claim beside the others. `rest`: where all of it stands. */
export interface Told { title?: string; text: string; cut?: { weight: number; rest: string } }
const headed = (title: string | undefined, text: string): string => (title ? `\n===== ${title} =====\n${text}` : text);

/** All parts as one text, in no more signs than `room` as far as that can be: what is short stays whole, and only the longest are cut. */
export function fitted(told: readonly Told[], room: number): string {
  const asOne = (share: number): string =>
    told.map((t) => headed(t.title, t.cut ? cutAtSection(t.text, share * t.cut.weight, t.cut.rest) : t.text)).join('\n');
  const whole = asOne(Infinity);
  if (whole.length <= room) return whole;
  // The largest share for a weight of one with which all of them fit: a cut at a section leaves room that others can use.
  let [fits, most] = [0, Math.max(0, ...told.map((t) => t.text.length))];
  while (most - fits > STEP) {
    const share = (fits + most) / 2;
    if (asOne(share).length <= room) fits = share; else most = share;
  }
  return asOne(fits);
}
const STEP = 20;

/** signs that the line at a cut may take, and how much of its share a text keeps at least, wherever it is cut */
const [NOTICE, LEAST] = [220, .5];
/** The text up to the last heading that fits; without one up to a paragraph, a line, a word. Below it stands where the rest is, and what is told there. */
export function cutAtSection(text: string, room: number, rest: string): string {
  if (text.length <= room) return text;
  const most = Math.max(0, Math.floor(room) - NOTICE);
  const ends = [/\n(?=#+ )/g, /\n\n/g, /\n/g, / /g].map((edge) => [...text.slice(0, most + 1).matchAll(edge)].at(-1)?.index ?? 0);
  const end = ends.find((at) => at >= most * LEAST) ?? Math.max(...ends);
  const left = [...text.slice(end).matchAll(/^#+ ([^\n]+)$/gm)].map((m) => strip(m[1]));
  const told = left.length ? ` It tells of: ${shortened(left.join('; '), NOTICE / 2)}` : '';
  return `${strip(text.slice(0, end))}\n[Cut here. The rest: ${rest}.${told}]`;
}

/** At most so many signs, ending behind a word. */
export function shortened(text: string, most: number): string {
  if (text.length <= most) return text;
  const at = text.lastIndexOf(' ', most - 3);
  return `${text.slice(0, at > 0 ? at : most - 3).replace(/[\s,;:.(]+$/, '')} ...`;
}
