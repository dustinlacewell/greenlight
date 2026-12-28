/** Every picture opens as itself: one still of a sheet in the address, in a note, and cut out by the server. */
import { describe, expect, it } from 'vitest';
import { liesIn } from '../server/model/made-sheet.ts';
import { middle, onSheet, onStill } from '../src/things/cell.ts';
import { fileThing, pageOf, thingIn, withThing } from '../src/things/thing.ts';
import { across } from '../src/things/useTurn.ts';

const cell = { x: 650, y: 300, w: 600, h: 250, of: { w: 2500, h: 1500 } };
const other = { ...cell, x: 1900 };
const sheet = 'studio/output/market/sheet.png';

describe('one still of a sheet in the address', () => {
  it('comes back with its place and its name', () => {
    const thing = fileThing(sheet, { name: 'The grip', cell });
    const url = withThing('/film/made?shot=market', thing);
    expect(url).toContain(`open=picture@650-300-600-250-2500-1500:${sheet}`);
    expect(thingIn(url)).toEqual(thing);
    expect(pageOf(url)).toBe('/film/made?shot=market');
  });
  it('a place outside of its sheet is no place', () => {
    expect(thingIn(`/?open=picture@2000-300-600-250-2500-1500:${sheet}`)).toEqual({ kind: 'picture', of: sheet });
  });
});

describe('a point on one still', () => {
  it('is kept as a point of the sheet, and is found on that still alone', () => {
    const at = onSheet(0.5, 0.2, cell);
    const back = onStill(at.x, at.y, cell)!;
    expect([back.x, back.y].map((n) => +n.toFixed(6))).toEqual([0.5, 0.2]);
    expect(onStill(at.x, at.y, other)).toBeUndefined();
    expect(middle(sheet, cell)).toEqual({ file: sheet, x: 0.38, y: 425 / 1500 });
  });
});

describe('what the server cuts', () => {
  it('is a piece that lies in the picture, and nothing else', () => {
    const size = { w: 2500, h: 1500 };
    expect(liesIn('650,300,600,250', size)).toBe(true);
    for (const bad of ['2000,300,600,250', '0,0,0,10', '1,2,3', '-1,0,5,5', '1,2,3,4;scale', '']) expect(liesIn(bad, size)).toBe(false);
    expect(liesIn('0,0,5,5', undefined)).toBe(false);
  });
});

it('a swipe goes across, and a scroll is none', () => {
  expect([across(-80, 10), across(80, -10), across(-80, 90), across(-20, 0)]).toEqual([1, -1, undefined, undefined]);
});
