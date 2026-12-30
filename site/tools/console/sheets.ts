/**
 * Which pictures the console is made of. Each is one sheet that is cut in nine: its corners stay, its sides are laid end to
 * end, so one sheet makes a key of any size. The sizes here and in src/console/console.css belong together. Pure.
 */
import { COS, PERIOD, SIN, UP, topAt, type Cap, type Hole, type Scene } from './solid.ts';
import { lightOf, over, shown, whiteOver, blackOver } from './light.ts';
import type { Lamp, Seen, Skin } from './trace.ts';

/** px of the page: what is kept of a corner, the whole key in its sheet, and the room for its shadow */
export const [CORNER, ROOM] = [12, 10];
export const KEY = 2 * CORNER + PERIOD;

export const BLACK: Skin = { albedo: .022, rough: .50, cut: .30, shine: .045 };
/** the keys are moulded a shade lighter than the desk */
export const MOULD: Skin = { albedo: .1, rough: .46, cut: .25, shine: .075 };
/** The pale one is drawn by shadow: its top stays well under white, so that only its rim comes near it. Its skin shows by its relief, its edges are polished by the tool. */
export const PALE: Skin = { albedo: .46, rough: .55, cut: .17, shine: .16 };
/** the floor of a slot: soft, and takes nearly all light */
const FELT: Skin = { albedo: .008, rough: .8, cut: .8, shine: .012 };

/** One lamp hangs behind the desk. The page tells each key how far to the left or the right of it that key lies. */
export const LAMP: Lamp = { round: 0, above: 34, wide: 7, power: 1 };
const ASIDE: Lamp = { round: -72, above: 30, wide: 8, power: .7 };
/** what the walls of the room throw back: nearly nothing */
const ROOM_AIR: Lamp = { round: 0, above: 46, wide: 180, high: 44, power: .16 };
/** the film stands at the edge of the desk, on any side of a key: north, east, south, west of it */
const FILM: Lamp[] = [0, 90, 180, 270].map((round) => ({ round, above: 21, wide: 34, high: 14, power: 2.6 }));
/** a pale wall far behind the one who sits there, to the left: the front of a key and its near edge are seen by it */
const WALL: Lamp = { round: 208, above: 27, wide: 24, high: 9, power: 1.5 };
export const LAMPS: Lamp[] = [LAMP, ROOM_AIR, ASIDE, ...FILM, WALL];
/** what one place gets of each lamp, in that order */
export type Light = ArrayLike<number>;
export const lamp = (l: Light) => l[0] + l[1] + l[7];
const film = (l: Light) => Math.max(l[3], l[4], l[5], l[6]);

const [GAP, LEAN, EDGE] = [1.3, .09, .8];
/** half the depth of the hole on the desk, so that key and hole together are `high` px on the page */
const deep = (high: number) => (high - UP * SIN + (GAP + LEAN * UP) * COS) / (2 * COS);
const hole = (wide: number, high: number, corner = 5): Hole => ({ hx: wide / 2, hy: deep(high), corner, floor: -9, lip: .4 });
const cap = (wide: number, high: number, depth: number, corner = 3.9): Cap => ({ hx: wide / 2 - GAP, hy: deep(high) - GAP, corner, top: topAt(depth), lean: LEAN, edge: EDGE });

/** A sheet: what is looked at, through which window, and how its light becomes colour and share. */
export interface Take { scene: Scene; seen: Seen; skin: Skin; /** left, top, width, height in px of the page */ window: [number, number, number, number] }
export interface Sheet { name: string; /** the colour of the moulding itself, as an exponent for red, green and blue: near white it has none, in the shade it is warm */ tint?: readonly number[]; takes: Take[]; /** the lights of each take at one dot, and how much of the dot each covers; gives grey 0..1 and share 0..1 */ dot: (lights: Light[], covers: number[], bare: Light) => [number, number] }

export const GRAIN = .16;
const foot = deep(KEY) * COS;
const window = (depth: number, room = 0): Take['window'] => [-KEY / 2 - room, foot - KEY - room + (UP - topAt(depth)) * SIN, KEY + 2 * room, KEY + 2 * room];
const key = (depth: number, skin: Skin): Take => ({ scene: skin === PALE ? { cap: cap(KEY, KEY, depth, 5), hole: hole(KEY, KEY, 6.2), grain: .85 * GRAIN } : { cap: cap(KEY, KEY, depth), hole: hole(KEY, KEY), grain: GRAIN }, seen: 'cap', skin, window: window(depth) });
const well = (depth: number): Take => ({ scene: { cap: cap(KEY, KEY, depth), hole: hole(KEY, KEY), grain: GRAIN }, seen: 'plate', skin: BLACK, window: window(0, ROOM) });

const [SLOT_ROOM, FLOOR] = [4, -2.6];
const slot: Take = { scene: { hole: { hx: KEY / 2, hy: KEY / 2 / COS, corner: 8, floor: FLOOR, lip: .7 }, grain: GRAIN, deep: FELT }, seen: 'plate', skin: BLACK, window: [-KEY / 2 - SLOT_ROOM, -KEY / 2 - SLOT_ROOM, KEY + 2 * SLOT_ROOM, KEY + 2 * SLOT_ROOM] };

/** The knob of a fader: a small cap with a line cut across it, that rides over a groove. */
export const KNOB = { wide: 12, high: 20, room: 8 };
const kDeep = (KNOB.high - UP * SIN) / (2 * COS);
const knobScene: Scene = { cap: { hx: KNOB.wide / 2, hy: kDeep, corner: 1.8, top: UP, lean: .14, edge: .6, groove: true }, grain: GRAIN };
const kw: Take['window'] = [-KNOB.wide / 2 - KNOB.room, kDeep * COS - KNOB.high - KNOB.room, KNOB.wide + 2 * KNOB.room, KNOB.high + 2 * KNOB.room];
/** the pale key is held brighter than the lamp alone would make it: it is the one that has to be found */
const HELD = 6.4;
/** so much of the pale wall in front reaches it: the lamp behind it draws it, and its front stands in shade */
const FRONT = .11;
const paleLamp = (l: Light) => l[0] + .5 * l[1] + FRONT * l[7];
const FLAT: Scene = { ...knobScene, hole: { hx: .01, hy: .01, corner: 0, floor: -.01, lip: 0 } };

const solid = (l: number, cover: number): [number, number] => [shown(l), cover];
const added = (under: number, more: number, cover: number): [number, number] => [1, cover * whiteOver(under, more)];
/** only what an edge or a wall gets more of the film than the bare desk */
const rims = (l: Light, bare: Light, cover: number): [number, number] => added(lamp(bare), Math.max(0, film(l) - 1.25 * film(bare)), cover);
/** a thing on the plate, over the page's own ground */
const onGround = (l: number, bare: Light, much = 1): [number, number] => { const { white, share } = over(lamp(bare), l); return [white ? 1 : 0, share * much]; };

/** bone, not paper */
const BONE = [.945, 1, 1.09];
const caps = (name: string, skin: Skin, held = 1, tint?: number[], by = lamp): Sheet[] => [
  { name: `${name}-up`, tint, takes: [key(0, skin)], dot: ([l], [c]) => solid(held * by(l), c) },
  { name: `${name}-down`, tint, takes: [key(1, skin)], dot: ([l], [c]) => solid(held * by(l), c) },
  { name: `${name}-aside`, takes: [key(0, skin)], dot: ([l], [c]) => added(held * by(l), held * l[2], c) },
  { name: `${name}-film`, takes: [key(0, skin)], dot: ([l], [c]) => added(held * by(l), film(l), c) },
];
/** the ground under a hole is seen into; round it, only what a key changes on the desk is drawn */
export const SHEETS: Sheet[] = [
  ...caps('key', MOULD),
  ...caps('pale', PALE, HELD, BONE, paleLamp),
  { name: 'well', takes: [well(1)], dot: ([l], [c], bare) => onGround(lamp(l), bare, c) },
  { name: 'cast', takes: [well(1), well(0)], dot: ([a, b], [c]) => [0, c * blackOver(lamp(a), Math.min(lamp(a), lamp(b)))] },
  { name: 'well-film', takes: [well(1)], dot: ([l], [c], bare) => rims(l, bare, c) },
  { name: 'slot', takes: [slot], dot: ([l], [c], bare) => onGround(lamp(l), bare, c) },
  { name: 'slot-film', takes: [slot], dot: ([l], [c], bare) => rims(l, bare, c) },
  { name: 'knob', takes: [{ scene: knobScene, seen: 'cap', skin: MOULD, window: kw }, { scene: FLAT, seen: 'plate', skin: BLACK, window: kw }],
    dot: ([k, p], [c], bare) => {
      const [grey, share] = onGround(lamp(p), bare);
      const under = grey ? 1 : 0;
      const all = c + share * (1 - c);
      return all ? [(shown(lamp(k)) * c + under * share * (1 - c)) / all, all] : [0, 0];
    } },
  { name: 'knob-film', takes: [{ scene: knobScene, seen: 'cap', skin: MOULD, window: kw }], dot: ([l], [c]) => added(lamp(l), film(l), c) },
];

/**
 * The small lamp in a key: a slit of light, flush with the cap, and what it throws on the skin around it. It is a sheet of
 * shares alone: the page gives it the colour.
 */
export const LENS = { wide: 3, high: 10, room: 10, proud: .55, power: 1.5 };

/** The light on the bare desk is brought to the ground colour of the page, so that all the rest stands in proportion to it. */
export const GROUND = lightOf(0x17 / 255);
export const BARE: Take = { scene: { hole: { hx: .01, hy: .01, corner: 0, floor: -.01, lip: 0 }, grain: GRAIN }, seen: 'plate', skin: BLACK, window: [30, 30, 12, 12] };
