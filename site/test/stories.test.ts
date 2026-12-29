import { describe, expect, it } from 'vitest';
import type { Beat, Story } from '../shared/history.ts';
import { craftWords } from '../server/departments/craft-words.ts';
import { facing, namedItems, quarrelOf, skillsOf, techniqueOf } from '../server/departments/skills.ts';
import { saysOf } from '../server/model/history/stories.ts';
import { byWorth } from '../src/departments/front/worth.ts';
import { historyAt, readAt, tabOf } from '../src/history/address.ts';
import { parse } from '../src/route.ts';
import { keysOf, split, standsAt, waits } from '../src/history/stories/steps.ts';
import { nextIn } from '../src/things/along.ts';

const beat = (ts: number, more: Partial<Beat> = {}): Beat => ({ ts, row: `r${ts}`, who: 'Light', answers: [], file: { path: `a/${ts}.png`, mtime: ts, kind: 'image' }, ...more } as Beat);
const answer = { ts: 9, row: 'x', words: 'yes' };

describe('the steps of a story', () => {
  it('stands at what was shown or answered last, not at the newest try', () => {
    const beats = [beat(1), beat(2, { sent: true }), beat(3)];
    expect(standsAt(beats)!.ts).toBe(2);
    expect(standsAt([beat(1), beat(3)])!.ts).toBe(3);
    expect(waits(beats)).toBe(true);
    expect(waits([beat(1), beat(2, { sent: true, answers: [answer] })])).toBe(false);
  });
  it('tells a long one by its first step, where it stands and what was answered, in order', () => {
    const beats = Array.from({ length: 40 }, (_, i) => beat(i, i === 20 || i === 30 ? { answers: [answer] } : {}));
    const keys = keysOf(beats, 5).map((b) => b.ts);
    expect(keys).toHaveLength(5);
    expect(keys).toEqual([...keys].sort((a, b) => a - b));
    expect(keys).toEqual(expect.arrayContaining([0, 20, 30]));
  });
  it('tells the first two large on a thin day', () => {
    const story = (id: string, n: number) => ({ id, beats: Array.from({ length: n }, (_, i) => beat(i)) }) as unknown as Story;
    expect(split([story('a', 1), story('b', 1), story('c', 1)]).large.map((s) => s.id)).toEqual(['a', 'b']);
    expect(split([story('a', 1), story('b', 9)]).large.map((s) => s.id)).toEqual(['b']);
  });
  it('gives each its address', () => {
    const at = { day: '2026-12-28', story: 'harbour/first' };
    const [path, search] = historyAt(at).split('?');
    expect(readAt(parse(path, `?${search}`))).toEqual(at);
    expect(tabOf(at)).toBe('day');
    expect(historyAt({ day: '2026-12-28', hours: true })).toBe('/day/2026-12-28/hours');
  });
});

describe('what a maker says of a picture', () => {
  it('passes over rows of measurements and the names of files', () => {
    expect(saysOf('Numbers: 56 s (.85,.32,-.42), 60 (.89,.29), 62. Today the land lies on the sea and nobody sees the light. More.', new Set())).toMatch(/^Today the land lies/);
    expect(saysOf('`a-1.png`: eight pictures of it in `b.png`. Your two points are in now. More.', new Set())).toMatch(/^Your two points are in now/);
    expect(saysOf('The harbour wall, old and new beside each other: try/wall-old-and-new.png.', new Set())).toBe('The harbour wall, old and new beside each other.');
    expect(saysOf('`a-1.png` 1 2 3 4 5 6 7', new Set())).toBeUndefined();
  });
});

describe('one after the other', () => {
  it('steps on and stops at both ends', () => {
    expect(nextIn(['a', 'b'], 'a', 1)).toBe('b');
    expect(nextIn(['a', 'b'], 'b', 1)).toBeUndefined();
    expect(nextIn(['a', 'b'], 'a', -1)).toBeUndefined();
    expect(nextIn(['a', 'b'], 'z', 1)).toBeUndefined();
  });
});

const JOURNAL = `# Matter
## 2. What we can do now
| Skill | Part | Cost | Best piece |
|---|---|---|---|
| Buoy: cut metal | \`buoy\` | 2 s | \`gem-1.png\`: "LIKE A REAL TIDE" |
| Timber | \`stock/matter/timber\` | 1 s | \`vein.png\`, liked |

## 5. The argument: must wood be old?
**Grown.** A place alone can't know its neighbours.

**Described.** A rule has any size.

**First blow:** a stranger took the ruled one. **The test that settles it:** \`open/grown.md\`.
`;
describe('the front of a department', () => {
  it('reads its skills with their best piece, the mark and the words', () => {
    const [buoy, timber] = skillsOf(JOURNAL);
    expect(buoy).toEqual({ name: 'Buoy', more: 'Cut metal', part: 'buoy', best: ['gem-1.png'], words: 'LIKE A REAL TIDE' });
    expect(timber).toMatchObject({ name: 'Timber', grade: 'liked', best: ['vein.png'] });
  });
  it('finds the technique of a skill by its name, then by its first picture, and never by a word in passing', () => {
    const page = (title: string, low = '') => ({ title, low });
    const pages = [page('A rope with its own will', 'first.png and gem-1.png on matter and buoy'), page('A quay with a past'), page('One drop', 'vein.png')];
    expect(techniqueOf(pages, { name: 'A quay with a past' })?.title).toBe('A quay with a past');
    expect(techniqueOf(pages, { name: 'Timber', picture: 'x/vein.png' })?.title).toBe('One drop');
    expect(techniqueOf(pages, { name: 'Buoy', picture: 'x/gem-1.png' })).toBeUndefined();
  });
  it('reads the two sides of an argument, and leaves out what is only a file', () => {
    const q = quarrelOf(JOURNAL)!;
    expect(q.question).toBe('Must wood be old?');
    expect(q.sides.map((s) => s.name)).toEqual(['Grown', 'Described']);
    expect(q.since.map((s) => s.name)).toEqual(['First blow']);
    expect(quarrelOf('# Nothing yet')).toBeUndefined();
  });
  it('gives each side its picture, also where only one is named', () => {
    const [grown, ruled] = [{ path: 'x/grown.png' }, { path: 'x/ruled.png' }];
    const sides = [{ name: 'Grown' }, { name: 'Described' }];
    expect(facing(sides, [ruled, grown])).toEqual([grown, ruled]);
    expect(facing(sides, [ruled])).toBeUndefined();
    expect(facing(sides, [{ path: 'x/a.png' }, { path: 'x/b.png' }])).toBeUndefined();
  });
  it('puts first what was praised and can be looked at', () => {
    const picture = { path: 'a.png', mtime: 1 };
    expect(byWorth([{ name: 'bare', grade: 'loved' }, { name: 'plain', picture }, { name: 'loved', picture, grade: 'loved' }]).map((s) => s.name)).toEqual(['loved', 'plain', 'bare']);
  });
  it('reads named items', () => { expect(namedItems('1. **Hold nearer.** 73 squares are empty.\n2. no name')).toEqual([{ name: 'Hold nearer', says: '73 squares are empty.' }]); });
});

describe('a technique', () => {
  it('gives what one sees, where it fails and its steps, and nothing it does not find', () => {
    const c = craftWords('**To the eye:** old soft rings.\n\n## Trap\nIt looks stamped.\n\n## How\n1. **Order.** Small ones first.\n2. **Dust.** It throws light back.\n');
    expect(c.eye).toBe('old soft rings.');
    expect(c.pieces).toEqual([{ name: 'Trap', says: 'It looks stamped.' }]);
    expect(c.steps?.items.map((i) => i.name)).toEqual(['Order', 'Dust']);
    expect(craftWords('Only text.')).toEqual({ pieces: [] });
  });
});
