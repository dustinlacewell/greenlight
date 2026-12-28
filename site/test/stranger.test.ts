/** "A stranger's thoughts": how their page is read, which film it is about, and where things stand on the strip. */
import { utimesSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { readStranger, strangerAnswer, type Stranger } from '../server/read/stranger.ts';
import { stripArgs } from '../server/read/stranger-strip.ts';
import { cellAt, cellsOf, stretches, widthFor } from '../src/desk/stranger/strip.ts';
import { fixture } from './fixture.ts';

const HEAD = '---\nwhat: a test\nstate: raw\nbasis: seen\nfrom: nobody\n---\n';
const PAGE = `${HEAD}- 0:00 | | round window
- 0:22 | surprised | stack of crates
- 0:36 | bored |
- 0:41 | |
- 1:06.5 | Lost | either this | or that
- 1:10 | no mood was written
not a line
- soon | bored | no time

## Meant
- 0:00 | a door
- 0:50 | no: it's only the rope

## Aside
- 0:10 | bored | not of the film
`;

describe('the page of a stranger', () => {
  const page = readStranger(PAGE);
  it('has their words, a bar in them too, and leaves out what has no time', () => {
    expect(page.seen).toEqual([{ at: 0, words: 'round window' }, { at: 22, words: 'stack of crates' }, { at: 66.5, words: 'either this | or that' }, { at: 70, words: 'no mood was written' }]);
  });
  it('a line without words changes only what they felt', () => {
    expect(page.feelings.map((f) => [f.at, f.mood])).toEqual([[0, undefined], [22, 'surprised'], [36, 'bored'], [41, undefined], [66.5, 'lost'], [70, undefined]]);
  });
  it('what was meant stands by itself; other parts are not read', () => {
    expect(page.meant).toEqual([{ at: 0, words: 'a door' }, { at: 50, words: "no: it's only the rope" }]);
    expect(readStranger(`${HEAD}- 0:01 | | a wall`).meant).toEqual([]);
  });
  it('Windows line ends, and a film they saw before it was made again', () => {
    const crlf = readStranger(`${HEAD.replace('from:', 'saw: an earlier version\nfrom:')}- 0:01 | bored | a wall`.replace(/\n/g, '\r\n'));
    expect(crlf).toMatchObject({ earlier: true, seen: [{ at: 1, words: 'a wall' }], feelings: [{ at: 1, mood: 'bored' }] });
  });
});

describe('the address', () => {
  const made: (() => void)[] = [];
  afterAll(() => made.forEach((f) => f()));
  const DIR = 'studio/output/opening/quay-gate';
  const film = (name: string, page = PAGE) => {
    const f = fixture();
    made.push(f.remove);
    f.put(`${DIR}/${name}`, page);
    return f;
  };
  const ask = (root: string, of: string) => strangerAnswer(root, new URL(`http://x/api/studio/stranger/${of}`));

  it('finds the film the page stands beside, under both names', () => {
    for (const name of ['door.stranger.md', 'door.mp4.stranger.md']) {
      const { root } = film(name);
      expect(ask(root, 'quay-gate?has').body).toEqual({ has: true });
      const told = ask(root, 'quay-gate').body as Stranger;
      expect(told.films.map((f) => [f.path, f.earlier])).toEqual([[`${DIR}/door.mp4`, undefined]]);
    }
  });
  it('a film newer than the thoughts was not the one they saw', () => {
    const { root } = film('door.stranger.md');
    const later = Date.now() / 1000 + 600;
    utimesSync(join(root, DIR, 'door.mp4'), later, later);
    expect((ask(root, 'quay-gate').body as Stranger).films[0].earlier).toBe(true);
  });
  it('nothing where nobody watched, where the film is gone, where no thought is written, or at a wrong address', () => {
    const { root } = film('gone.stranger.md');
    expect(ask(root, 'quay-gate?has').body).toEqual({ has: false });
    expect(ask(film('door.stranger.md', `${HEAD}nothing`).root, 'quay-gate').status).toBe(404);
    for (const of of ['second-door', 'nobody', '', '..%2f..', 'quay-gate/more']) expect(ask(root, of).status).toBe(404);
  });
});

describe('the strip', () => {
  const cells = cellsOf([{ at: 0, words: 'a' }, { at: 4, words: 'b' }, { at: 40, words: 'late' }], 20);
  it('a thought lasts until the next, the last until the end; past the end there is none', () => {
    expect(cells.map((c) => [c.at, c.to])).toEqual([[0, 4], [4, 20]]);
    expect([cellAt(cells, 3.9), cellAt(cells, 3.96), cellAt(cells, 19), cellAt(cellsOf([{ at: 2, words: 'x' }], 9), 1)]).toEqual([0, 1, 1, -1]);
  });
  it('joins one feeling written on two lines, and leaves out a word that has no room', () => {
    const felt = stretches([{ at: 0, mood: 'surprised' }, { at: 2, mood: 'surprised' }, { at: 3, mood: 'bored' }, { at: 5 }, { at: 12, mood: 'lost' }], 20, 200);
    expect(felt).toEqual([{ from: 0, to: 3, mood: 'surprised', named: true }, { from: 3, to: 5, mood: 'bored', named: false }, { from: 12, to: 20, mood: 'lost', named: true }]);
  });
  it('is wider than its room only where that is worth it, and never without end', () => {
    expect([widthFor(cells, 20, 1000, 56), widthFor(cells, 20, 100, 56), widthFor([{ at: 0, to: 0.01, words: 'x' }], 20, 100, 56)]).toEqual([1000, 280, 1000]);
  });
  it('its stills are of the middles of twelve equal parts', () => {
    const args = stripArgs('a.mp4', 24);
    expect(args[args.indexOf('-ss') + 1]).toBe('1.000');
    expect(args[args.indexOf('-vf') + 1]).toMatch(/^fps=12\/24\.000,.*tile=12x1$/);
  });
});
