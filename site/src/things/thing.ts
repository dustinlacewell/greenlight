/**
 * What the site speaks of, and how an opened thing stands in the address of the page it is opened over:
 * `?open=clip@12.5:output/harbour/x.mp4`, and `&called=<name>` where the page it is opened from knows its name. One
 * still of a sheet has its place there, `picture@<x>-<y>-<wide>-<high>-<the sheet's own two>:<path>`; Pure.
 */
import type { MadeCell } from '../../server/model/made-types.ts';
import { kindOfPath } from '../shot/kind.ts';

export const KINDS = ['clip', 'picture', 'sound', 'shot', 'scene', 'verdict', 'note', 'talk', 'frame', 'marked'] as const;
export type Kind = (typeof KINDS)[number];

/** `of`: the path of a file, or the id of what isn't a file. `at`: the second a clip or a sound begins at; of a talk, the minute of the day; of a frame to draw on, its very second. `marked`: a frame they drew on, by its picture. `name`: what the page calls it, before any name found here. `cell`: the one still of a sheet that is meant. */
export interface Thing { kind: Kind; of: string; at?: number; name?: string; cell?: MadeCell }

const FILE = { video: 'clip', audio: 'sound', image: 'picture' } as const;
export const fileThing = (file: string, { at, name, cell }: Pick<Thing, 'at' | 'name' | 'cell'> = {}): Thing =>
  ({ kind: FILE[kindOfPath(file)], of: file, ...(at === undefined ? {} : { at }), ...(name ? { name } : {}), ...(cell ? { cell } : {}) });

/** "14:05" as the minute of the day. */
export const minuteOf = (hour: string): number => +hour.slice(0, 2) * 60 + +hour.slice(3, 5);

export const talkThing = (path: string, hour?: string): Thing => ({ kind: 'talk', of: path, ...(hour && /^\d\d:\d\d/.test(hour) ? { at: minuteOf(hour) } : {}) });

const placeOf = ({ kind, at, cell }: Thing) => (cell ? `@${[cell.x, cell.y, cell.w, cell.h, cell.of.w, cell.of.h].join('-')}` : at === undefined ? '' : `@${+at.toFixed(kind === 'frame' ? 3 : 1)}`);
const written = (thing: Thing) => `${thing.kind}${placeOf(thing)}:${thing.of}`;

function cellOf(numbers: string): MadeCell | undefined {
  const [x, y, w, h, wide, high] = numbers.split('-').map(Number);
  return w && h && x + w <= wide && y + h <= high ? { x, y, w, h, of: { w: wide, h: high } } : undefined;
}

function read(value: string): Thing | undefined {
  const m = /^([a-z]+)(?:@(\d+(?:\.\d+)?)|@(\d+(?:-\d+){5}))?:(.+)$/s.exec(value);
  if (!m || !(KINDS as readonly string[]).includes(m[1])) return undefined;
  const cell = m[3] ? cellOf(m[3]) : undefined;
  return { kind: m[1] as Kind, of: m[4], ...(m[2] === undefined ? {} : { at: +m[2] }), ...(cell ? { cell } : {}) };
}

/** Paths stay readable in the address: only what would break it is written in signs. */
const quiet = (value: string) => encodeURIComponent(value).replaceAll('%2F', '/').replaceAll('%3A', ':').replaceAll('%40', '@');

/** The page alone, without what is opened over it, the settings window (settings/address.ts) too. */
export function pageOf(url: string): string {
  const cut = url.indexOf('?');
  if (cut < 0) return url;
  const rest = url.slice(cut + 1).split('&').filter((part) => part && !/^(open|called|settings)=/.test(part));
  return rest.length ? `${url.slice(0, cut)}?${rest.join('&')}` : url.slice(0, cut);
}

export function withThing(url: string, thing: Thing): string {
  const page = pageOf(url);
  return `${page}${page.includes('?') ? '&' : '?'}open=${quiet(written(thing))}${thing.name ? `&called=${quiet(thing.name)}` : ''}`;
}

export function thingIn(url: string): Thing | undefined {
  const cut = url.indexOf('?');
  const asked = new URLSearchParams(cut < 0 ? '' : url.slice(cut));
  const thing = read(asked.get('open') ?? '');
  const name = asked.get('called');
  return thing && { ...thing, ...(name ? { name } : {}) };
}
