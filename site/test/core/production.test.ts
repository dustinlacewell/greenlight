/** A production is found by its settings file, and names its own places. */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { brought, counts, fileNamed, findProduction, handsOn, openProduction, pageNamed, pieceNames, placeNamed, rel, shown, somewhere } from '../../../core/production.ts';

const top = realpathSync.native(mkdtempSync(join(tmpdir(), 'greenlight-core-')));
const [one, two] = [join(top, 'one'), join(top, 'two')];
const put = (path: string, text = 'x') => { mkdirSync(join(path, '..'), { recursive: true }); writeFileSync(path, text); };
put(join(one, 'greenlight.json'), '\uFEFF{"name": "Harbour", "since": "2027-03-02 09:00", "not_pieces": ["code"], "paths": {"areas": "work/areas"}}');
put(join(two, 'greenlight.json'), '{}');
for (const file of ['work/areas/harbour/quay/idea.md', 'work/areas/harbour/room/talk.md', 'work/areas/harbour/code/a.md', 'work/areas/harbour/_old/a.md', 'studio/stock/lamp/card.md',
  'studio/departments/light/handbook/soft.md', 'studio/departments/light/journal.md', 'studio/departments/light/exam-1/a.md', 'studio/departments/production/open/board.md', 'intake/b.png', 'intake/a/.hidden', 'intake/c.half']) put(join(one, file));
afterAll(() => rmSync(top, { recursive: true, force: true }));
const p = openProduction(one);

describe('a production', () => {
  it('is the one we stand in, or the one that is named', () => {
    expect(findProduction({}, join(one, 'work/areas')).root).toBe(one);
    expect(findProduction({ GREENLIGHT_PRODUCTION: two }, top).root).toBe(two);
    expect(findProduction({ GREENLIGHT_CONFIG: join(one, 'greenlight.json') }, one).settings.name).toBe('Harbour');
    expect(() => findProduction({}, top)).toThrow('No greenlight.json here or above. Begin a production: greenlight init FOLDER');
  });
  it('is none where the place and the environment name two: nobody may write into the wrong one', () => {
    expect(() => findProduction({ GREENLIGHT_PRODUCTION: two }, join(one, 'work'))).toThrow(`You stand in the production ${one}, but the environment names ${two}. Nothing was done.`);
  });
  it('fills in what the settings leave out', () => {
    expect([p.paths.areas, p.paths.vision, p.pages.board, p.settings.patron, p.settings.week.aim]).toEqual(['work/areas', 'studio/vision', 'studio/departments/production/open/board.md', 'the patron', 96]);
  });
  it('knows its places', () => {
    expect(pieceNames(p, 'harbour')).toEqual(['quay']);
    expect([placeNamed(p, '\\harbour\\quay/'), placeNamed(p, '-')]).toEqual(['harbour/quay', '-']);
    for (const no of ['', '.', '../one', 'nowhere']) expect(() => placeNamed(p, no)).toThrow('There is no area or piece');
    expect(() => somewhere(p, '-')).toThrow('has no room');
  });
  it('names a file from its top, wherever one stands', () => {
    const file = 'work/areas/harbour/quay/idea.md';
    expect([rel(p, file, top), rel(p, 'quay/idea.md', join(one, 'work/areas/harbour')), rel(p, join(one, file), top), rel(p, 'quay/not-yet.md', join(one, 'work'))])
      .toEqual([file, file, file, 'quay/not-yet.md']);
    expect(() => rel(p, join(two, 'a.md'), one)).toThrow('lies outside');
    expect(() => fileNamed(p, 'quay/none.md', one)).toThrow('quay/none.md: no such file.');
    expect([shown(p, join(one, file)), shown(p, join(two, 'a.md'))]).toEqual([file, join(two, 'a.md').replaceAll('\\', '/')]);
  });
  it('knows what the next maker is handed', () => {
    expect([pageNamed(p, 'light/handbook/soft.md'), pageNamed(p, 'stock/lamp'), pageNamed(p, '../two/greenlight.json')]).toEqual([join(one, 'studio/departments/light/handbook/soft.md'), join(one, 'studio/stock/lamp/card.md'), undefined]);
    const given = (file: string) => handsOn(p, join(one, file));
    expect(['studio/departments/light/handbook/soft.md', 'studio/stock/lamp/card.md', 'studio/departments/light/journal.md', 'studio/departments/light/exam-1/a.md', 'studio/departments/production/open/board.md', 'intake/b.png'].map(given))
      .toEqual([true, true, false, false, false, false]);
  });
  it('tells what was laid into the intake, and counts from its day on', () => {
    expect(brought(p)).toEqual(['intake/b.png']);
    const now = new Date(2027, 2, 5);
    expect([counts(p, '2027-03-02 08:59', now), counts(p, '2027-03-02 09:00', now), counts(p, '', now), counts(openProduction(two), '', now)]).toEqual([false, true, false, true]);
  });
});
