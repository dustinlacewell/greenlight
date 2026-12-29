/** "Made how": the pages read into a path, the sheets cut into stills, and the address that gives it. */
import { afterAll, describe, expect, it } from 'vitest';
import { plain, reviews, theirWords } from '../server/model/made-words.ts';
import { homeOf, makersOf, parts } from '../server/model/made-talks.ts';
import { cut, spread } from '../server/model/made-sheet.ts';
import type { TalkRow } from '../server/model/studio-talks.ts';
import { sizeIn } from '../server/read/made-disk.ts';
import { holds } from '../server/read/made-shot.ts';
import { madeAnswer } from '../server/read/made.ts';
import { fixture, PNG } from './fixture.ts';

const talk = (title: string, start: string, works: string[]): TalkRow =>
  ({ page: `12-26/${start.replace(':', '')}-${title.replace(/\W+/g, '-')}.md`, title, model: '', start: `2026-12-26 ${start}`,
    last: `2026-12-26 ${start}`, turns: 2, works });

describe('the pages of the crew, read', () => {
  it('a review is a later turn of the director with numbered points; their quoted words stand apart', () => {
    const r = reviews([{ hour: '21:30', who: 'director', text: '1. The order.' }, { hour: '22:28', who: 'maker', text: '1. Not mine.' },
      { hour: '22:29', who: 'director', text: 'Go.\n1. The start is wrong. More.\n2. PACE, the patron tonight: "they move too fast, truly".' }]);
    expect(r).toEqual([{ hour: '22:29', points: ['The start is wrong.'], yours: ['they move too fast, truly'] }]);
  });
  it('their words begin where they name the thing; file names never show', () => {
    expect(theirWords('Good stuff. Show the crossings jumping.', 'The crossing')).toBe('Show the crossings jumping.');
    expect(plain('See `try/matter/nets*` at D:/tower-film/a/b.png now (`fight/x.md`, whole), it is **good**.')).toBe('See at now, it is good.');
    expect(plain('The gate, old and new: try/looks/gate-old-and-new.png. It holds.')).toBe('The gate, old and new. It holds.');
  });
});

describe('who worked on what', () => {
  it('a talk belongs to the folder of the first thing it names', () => {
    expect(homeOf({ works: ['areas/market/brief', 'areas/market/stroll/fight/hunter'] })).toBe('market/stroll');
    expect(homeOf({ works: ['departments/production/open/site-20', 'areas/market/stroll'] })).toBeUndefined();
  });
  it('whoever only judged is no maker, and the first stands first', () => {
    const rows = [talk('Stroll builder: the dark shuts', '21:30', []), talk('Stroll: the critic of all', '21:23', []), talk('Market: the squall', '19:17', [])];
    expect(makersOf(rows).map((r) => r.title)).toEqual(['Market: the squall', 'Stroll builder: the dark shuts']);
  });
  it('two makers on one folder are one part; the title says whose folder is theirs', () => {
    const dirs = ['areas/market/crossing', 'areas/market/crossing/body', 'areas/market/crossing/squall'];
    const p = parts([talk('Market: the body of the crossing', '19:17', ['areas/market/crossing', 'areas/market/crossing/squall', 'areas/market/crossing/body']),
      talk('Market: the squall in the gap', '19:17', ['areas/market/crossing/squall']),
      talk('Market: the crossing\'s body, second maker', '19:43', ['areas/market/crossing/body'])], 'market/crossing', dirs);
    expect(p.map((x) => [x.folder, x.talks.length])).toEqual([['areas/market/crossing/body', 2], ['areas/market/crossing/squall', 1]]);
  });
  it('where a shot names its pictures', () => {
    expect(holds('studio/output/film/market-journey-*', 'studio/output/film/market-journey-1.mp4')).toBe(true);
    expect(holds('studio/areas/opening/x', 'studio/areas/opening/xy/a.png')).toBe(false);
  });
});

/** A grey picture of `cols` by `rows` stills, each its own tone, with a band of one dark tone over each row if asked. */
function sheet(cols: number, rows: number, w: number, h: number, band = 0) {
  const data = new Uint8Array(cols * w * rows * (h + band)).fill(12);
  for (let y = 0; y < rows * (h + band); y++) {
    for (let x = 0; x < cols * w; x++) {
      const r = Math.floor(y / (h + band)), in_ = y % (h + band);
      if (in_ >= band) data[y * cols * w + x] = 60 + 40 * (Math.floor(x / w) + cols * r) + ((x + y) % 3);
    }
  }
  return cut(data, cols * w, rows * (h + band));
}

describe('a sheet, cut', () => {
  it('by its seams, with and without bands', () => {
    expect(sheet(2, 3, 160, 70).rows.map((r) => r.length)).toEqual([2, 2, 2]);
    expect(sheet(4, 2, 160, 70, 20).rows.map((r) => r.length)).toEqual([4, 4]);
    expect(sheet(1, 1, 320, 140).rows).toEqual([[{ x: 0, y: 0, w: 320, h: 140 }]]);
  });
  it('spreads from the first to the last', () => expect(spread([1, 2, 3, 4, 5, 6], 4)).toEqual([1, 3, 4, 6]));
  it('a picture\'s size from its head', () => expect(sizeIn(PNG)).toEqual({ w: 1, h: 1 }));
});

const f = fixture();
afterAll(() => f.remove());

f.put('studio/vision/timeline.json', JSON.stringify({ sections: [{ id: 'way', scenes: [{ id: 'market', shots: [
  { id: 'lights', name: 'Living nets', where: ['studio/areas/market/stroll', 'studio/output/film/market-journey-*'] },
  { id: 'bare', name: 'Bare', where: [] },
] }] }] }));
f.put('studio/output/film/market-journey-1.mp4', Buffer.from('0123456789'));
f.put('studio/verdicts/market.md', '# V\n\n## Cells\n- **the work:** `studio/output/film/market-journey-1.mp4`\n- **words:** "weak show" (2026-12-26 20:35; typed)\n- **verdict:** refused\n');
f.put('studio/areas/market/stroll/stroll.md', `---\nwhat: x\nfrom: them, on studio/output/film/market-journey-1.mp4\n---\n# The stroll\n\nSomebody walks.\n`);
f.put('studio/output/market/stroll/crate/sheet.png', PNG);
const maker = talk('Stroll maker: the crate', '20:38', ['areas/market/stroll/stroll']);
f.put('studio/record/index.json', JSON.stringify([maker]));
f.put(`studio/record/${maker.page}`, '# R\n\n## 20:38 The director\n\nFind something.\n');

const get = (id: string) => madeAnswer(f.root, new URL(`/api/studio/made/${id}`, 'http://x'));

describe('the address', () => {
  it('gives the path of a shot, from the pages alone', { timeout: 60_000 }, async () => {
    const { status, body } = await get('lights');
    const w = (body as any).works[0];
    expect([status, w.id, w.title]).toEqual([200, 'market/stroll', 'The stroll']);
    expect(w.cause).toMatchObject({ who: 'you', hour: '20:35', words: 'weak show' });
    expect(w.lanes).toMatchObject({ hour: '20:38', lanes: [{ name: expect.any(String) }] });
  });
  it('a shot with nothing written has no works; an unknown one is not there', async () => {
    expect((await get('bare')).body).toEqual({ shot: 'bare', name: 'Bare', works: [] });
    expect([(await get('nobody')).status, (await get('..%2Fx')).status]).toEqual([404, 404]);
  });
});
