import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { burnt } from '../server/media/burn.ts';
import { clockOf, frameOf, inFilm, secondOf, stepped } from '../shared/frame.ts';
import { markedName, pictureOf } from '../shared/marked.ts';
import { cleared, fitted, linesOf, LOOK, MOST_POINTS, pointIn, readLines, thinned, undone, withLine, type Drawing, type Line } from '../shared/strokes.ts';

const box = { left: 100, top: 50, width: 400, height: 200 };
const a: Line = [[0.1, 0.1], [0.2, 0.2]];
const b: Line = [[0.5, 0.5]];

describe('a point on the frame', () => {
  it('is a part of its width and height, and beside the frame its nearest edge', () => {
    expect(pointIn(box, 200, 100)).toEqual([0.25, 0.25]);
    expect(pointIn(box, 0, 900)).toEqual([0, 1]);
  });
  it('is the same place on a frame that is drawn on its side', () => {
    // A quarter turn to the right: the frame's left upper corner is at the right upper one of the screen.
    const side = { left: 0, top: 0, width: 200, height: 400 };
    expect(pointIn(side, 200, 0, true)).toEqual([0, 0]);
    expect(pointIn(side, 150, 100, true)).toEqual([0.25, 0.25]);
  });
});

describe('a drawing', () => {
  it('takes back the last thing done, a clear too', () => {
    let d: Drawing = withLine(withLine([], a), b);
    expect(linesOf(d)).toEqual([a, b]);
    d = cleared(d);
    expect(linesOf(d)).toEqual([]);
    expect(linesOf(withLine(d, b))).toEqual([b]);
    expect(linesOf(undone(d))).toEqual([a, b]);
    expect(linesOf(undone(undone(d)))).toEqual([a]);
  });
  it('does nothing for an empty line or a clear of nothing', () => {
    expect(withLine([], [])).toEqual([]);
    expect(cleared([])).toEqual([]);
  });
});

describe('fewer points', () => {
  const circle: Line = Array.from({ length: 2000 }, (_, i) => [0.5 + 0.2 * Math.cos(i / 318), 0.5 + 0.4 * Math.sin(i / 318)] as const);
  it('keep the ends and the shape', () => {
    expect(thinned([[0, 0], [0.5, 0.5], [1, 1]], 0.42)).toEqual([[0, 0], [1, 1]]);
    const thin = thinned(circle, 0.42);
    expect(thin.length).toBeLessThan(100);
    expect([thin[0], thin.at(-1)]).toEqual([circle[0], circle.at(-1)]);
  });
  it('fit what may be sent, however much was drawn', () => {
    const wild: Line[] = Array.from({ length: 40 }, (_, k) => Array.from({ length: 400 }, (_, i) => [(i % 20) / 20, ((i * 7 + k) % 40) / 40] as const));
    const out = fitted(wild, 0.42);
    expect(readLines(out)).toEqual(out);
    expect(JSON.stringify(out).length).toBeLessThan(50_000);
  });
});

it('lines from outside are taken in their shape alone', () => {
  expect(readLines([a, b])).toEqual([a, b]);
  expect(readLines([])).toEqual([]);
  const many = [Array.from({ length: MOST_POINTS + 1 }, () => [0, 0])];
  for (const bad of [undefined, 'x', [[]], [[[0.1]]], [[[2, 0]]], [[[0, Number.NaN]]], [[['0', 0]]], many]) expect(readLines(bad)).toBeUndefined();
});

describe('a frame by its second', () => {
  const film = { fps: 24, frames: 240 };
  it('is found again by the second that is written down', () => {
    for (let n = 0; n < 240; n++) expect(frameOf(secondOf(n, film), film)).toBe(n);
    const odd = { fps: 30000 / 1001, frames: 3000 };
    for (let n = 0; n < 3000; n++) expect(frameOf(secondOf(n, odd), odd)).toBe(n);
  });
  it('steps to its neighbours and stops at the ends', () => {
    expect(stepped(5, 1, film)).toBe(5.042);
    expect(stepped(5.042, -1, film)).toBe(5);
    expect(stepped(0, -1, film)).toBe(0);
    expect(stepped(99, 1, film)).toBe(secondOf(239, film));
  });
  it('stands in the film or not', () => {
    expect([0, 9.9, 10.5].map((s) => inFilm(s, film))).toEqual([true, true, true]);
    expect([-1, 12, Number.NaN].map((s) => inFilm(s, film))).toEqual([false, false, false]);
    expect(clockOf(65.042)).toBe('1:05.04');
  });
});

it('the files have one name for one answer', () => {
  const name = markedName('quay-gate', '2026-12-27 03:10', 45.042, 'abc-def-123456');
  expect(name).toBe('studio/vision/marks/quay-gate/2026-12-27-0310-at-45s-123456');
  expect([pictureOf(`${name}.png`), pictureOf(`${name}.json`), pictureOf()]).toEqual([`${name}.png`, undefined, undefined]);
});

describe('the line in the picture that is kept', () => {
  const [w, h] = [1000, 400];
  const at = (dots: Buffer, x: number, y: number) => '#' + dots.subarray((y * w + x) * 3, (y * w + x) * 3 + 3).toString('hex');
  it('lies where it was drawn, bright with a dark edge, on black and on white', () => {
    for (const ground of [0, 255]) {
      const out = burnt(Buffer.alloc(w * h * 3, ground), w, h, [[[0.25, 0.5], [0.75, 0.5]]]);
      expect(at(out, 500, 200)).toBe(LOOK.colour);
      expect(at(out, 500, 180)).toBe(ground ? '#ffffff' : '#000000');
      expect(at(out, 200, 200)).toBe(ground ? '#ffffff' : '#000000');
    }
  });
  it('has the colours of the page', () => {
    const css = readFileSync(join(import.meta.dirname, '../src/styles/colour.css'), 'utf8');
    const value = (name: string) => new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`).exec(css)?.[1];
    expect([value('drawn'), value('ink')]).toEqual([LOOK.colour, LOOK.edge]);
  });
});
