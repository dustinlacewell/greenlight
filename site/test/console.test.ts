/** The sums of the console: the travel of a key, the light on it, and what a fader, a meter and a chooser say. */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { stepIn } from '../src/console/chooser.ts';
import { shareOf, stepped, valueAt } from '../src/console/fader.ts';
import { readyTo, reelOf } from '../src/console/film/reel.ts';
import { Key } from '../src/console/Key.tsx';
import { linesOf, placeOf, tipOf } from '../src/console/tip/tip.ts';
import { aside, fallOn } from '../src/console/room/fall.ts';
import { after, atFloor, LATCHED, OVER, resistance, rests, type Motion, type Push } from '../src/console/switch/travel.ts';
import { nearer } from '../src/ui/table/nearer.ts';
import { mean } from '../tools/console/mean.ts';
import { blackOver, lightOf, over, shown, whiteOver } from '../tools/console/light.ts';

/** Every depth at each millisecond until it rests. */
function run(from: Motion, push: Push, most = 400): number[] {
  const all: number[] = [];
  for (let m = from; all.length < most && !(all.length && rests(m, push)); ) { m = after(m, push, 1); all.push(m.depth); }
  return all;
}
const up = { depth: 0, speed: 0 };

describe('a key', () => {
  it('has slack, then a bump, then gives way', () => {
    expect(resistance(.01)).toBeLessThan(resistance(.1));
    expect(resistance(.36)).toBeGreaterThan(2 * resistance(.55));
  });
  it('is at its floor within 110 ms, and slower over the bump than after it', () => {
    const down = run(up, { down: true, rest: 0 });
    expect(down.findIndex((depth) => atFloor({ depth, speed: 0 }))).toBeLessThan(110);
    const stay = (a: number, b: number) => down.filter((d) => d > a && d < b).length;
    expect(stay(.3, .45)).toBeGreaterThan(stay(.6, .75));
    expect(Math.max(...down)).toBeLessThan(1.06);
  });
  it('comes back quicker than it went, a hair too far', () => {
    const [down, back] = [run(up, { down: true, rest: 0 }), run({ depth: 1, speed: 0 }, { down: false, rest: 0 })];
    expect(back.length).toBeLessThan(down.length);
    expect(Math.min(...back)).toBeLessThan(0);
    expect(Math.min(...back)).toBeGreaterThanOrEqual(OVER);
  });
  it('that is on is held by its latch', () => expect(run({ depth: 1, speed: 0 }, { down: false, rest: LATCHED }).at(-1)).toBeCloseTo(LATCHED, 1));
  it('goes as far in few long frames as in many short ones', () => {
    let few: Motion = up, many: Motion = up;
    for (let i = 0; i < 3; i++) few = after(few, { down: true, rest: 0 }, 16);
    for (let i = 0; i < 6; i++) many = after(many, { down: true, rest: 0 }, 8);
    expect(few.depth).toBeCloseTo(many.depth, 2);
  });
  it('says that it is on, and stands there down from the first picture on', () => {
    const it = renderToStaticMarkup(createElement(Key, { on: true, children: 'Harbour' }));
    expect(it).toContain('aria-pressed="true"');
    expect(it).toContain(`--d:${LATCHED}`);
    expect(renderToStaticMarkup(createElement(Key, { sign: 'reply', 'aria-label': 'Reply' }))).not.toContain('aria-pressed');
  });
});

describe('the light of a film', () => {
  const dots = (left: number[], right: number[]) => Array.from({ length: 8 }, (_, i) => [...(i % 4 < 2 ? left : right), 255]).flat();
  const film = { box: { left: 400, top: 300, width: 400, height: 200 }, dots: dots([20, 60, 255], [255, 90, 20]), wide: 4, high: 2 };
  const key = (left: number, top: number) => ({ left, top, width: 60, height: 28 });
  it('falls on the side that faces it', () => {
    const left = fallOn(film, key(320, 390));
    expect(left.e[3]).toBeGreaterThan(5 * left.w[3]);
    expect(fallOn(film, key(560, 520)).n[3]).toBeGreaterThan(.2);
  });
  it('has the colour of the part that is near', () => {
    const [atBlue, atOrange] = [fallOn(film, key(320, 390)).e, fallOn(film, key(820, 390)).w];
    expect(atBlue[2]).toBeGreaterThan(atBlue[0]);
    expect(atOrange[0]).toBeGreaterThan(atOrange[2]);
  });
  it('gets less with the way, and a dark film gives none', () => {
    expect(fallOn(film, key(100, 390)).e[3]).toBeLessThan(fallOn(film, key(320, 390)).e[3] * .75);
    expect(fallOn({ ...film, dots: dots([0, 0, 0], [0, 0, 0]) }, key(320, 390)).e[3]).toBe(0);
  });
  it('and the lamp stands over the middle of the desk', () => {
    expect(aside(key(720, 0), 1500)).toBe(0);
    expect(aside(key(0, 0), 1500)).toBeLessThan(-.7);
  });
  it('passes into the next a part at a time, and comes to rest', () => {
    let [now, steps] = [[0, 0, 0] as [number, number, number], 0];
    for (let next = nearer(now, [200, 100, 50]); next !== now && steps < 99; next = nearer(now, [200, 100, 50])) { now = next; steps++; }
    expect(steps).toBeLessThan(20);
    expect(Math.abs(now[0] - 200)).toBeLessThan(2);
    expect(nearer([0, 0, 0], [200, 100, 50], true)).toEqual([200, 100, 50]);
  });
});

describe('a sheet laid over another', () => {
  it('shows what the sum of the two lights would show', () => {
    for (const under of [.004, .02, .3]) for (const more of [.001, .05, .4]) {
      const w = whiteOver(under, more);
      expect(shown(under) * (1 - w) + w).toBeCloseTo(shown(under + more), 9);
    }
    expect(shown(.2) * (1 - blackOver(.2, .05))).toBeCloseTo(shown(.05), 9);
    expect(over(.1, .05).white).toBe(false);
    expect(lightOf(shown(.37))).toBeCloseTo(.37, 9);
  });
});

describe('the other parts', () => {
  it('a fader is where the hand is, and stops at its ends', () => {
    const track = { left: 100, width: 212 };
    expect([100, 106, 206, 306, 400].map((x) => valueAt(x, track, 40, 12))).toEqual([0, 0, 20, 40, 40]);
    expect(valueAt(150, { left: 0, width: 8 }, 40, 12)).toBe(0);
    expect(shareOf(5, 0)).toBe(0);
    expect([stepped('ArrowLeft', 3, 40, 5), stepped('End', 3, 40, 5), stepped('a', 3, 40, 5)]).toEqual([0, 40, undefined]);
  });
  it('reads a tip line by line, a value apart from its name', () => {
    expect(linesOf(tipOf('The week', ['Used', '43 %'], undefined, 'Not known'))).toEqual([{ words: 'The week' }, { words: 'Used', value: '43 %' }, { words: 'Not known' }]);
  });
  it('puts a tip over its thing, under it where there is no room, and never past the edge', () => {
    const [tip, page] = [{ width: 200, height: 60 }, { width: 390, height: 800 }];
    expect(placeOf({ left: 150, top: 500, width: 40, height: 28 }, tip, page)).toEqual({ left: 70, top: 433 });
    expect(placeOf({ left: 0, top: 10, width: 40, height: 28 }, tip, page)).toEqual({ left: 8, top: 45 });
    expect(placeOf({ left: 380, top: 500, width: 10, height: 28 }, tip, page).left).toBe(182);
  });
  it('a chooser goes to the next that begins so', () => {
    const tides = ['High tide', 'Low tide', 'Half tide'];
    expect([stepIn('h', 0, tides), stepIn('ArrowUp', 0, tides), stepIn('End', 0, tides), stepIn('x', 0, tides), stepIn('Enter', 0, tides)]).toEqual([2, 0, 2, undefined, undefined]);
  });
  it('a film that ended does not play, and one that is quiet is not loud', () => {
    const film = { paused: false, ended: true, muted: true, volume: .7, readyState: 4 };
    expect(reelOf(film)).toEqual({ playing: false, quiet: true, loud: 0, waits: false });
    const buffered = { length: 2, start: (i: number) => [0, 20][i], end: (i: number) => [8, 30][i] };
    expect([readyTo({ buffered, currentTime: 3 }), readyTo({ buffered, currentTime: 22 }), readyTo({ buffered, currentTime: 12 })]).toEqual([8, 30, 12]);
  });
});

describe('a smaller sheet', () => {
  it('has the mean of the dots, and a clear one gives no colour', () => {
    const [bone, black, clear] = [[200, 180, 160, 255], [0, 0, 0, 255], [255, 0, 0, 0]];
    expect([...mean([...bone, ...black, ...bone, ...black], 2, 2)]).toEqual([100, 90, 80, 255]);
    expect([...mean([...bone, ...clear, ...bone, ...clear], 2, 2)]).toEqual([200, 180, 160, 128]);
  });
});
