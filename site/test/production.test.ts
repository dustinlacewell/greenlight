/** Which production this is, and where its folders lie: found once, with a default for all that is left out. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { findSettings, openProduction, readSettings } from '../server/production.ts';
import { DEFAULTS, DIR, inAreas, long, outputOf, pages, short, useFolders, workName } from '../shared/folders.ts';

const top = mkdtempSync(join(tmpdir(), 'greenlight-test-'));
afterAll(() => rmSync(top, { recursive: true, force: true }));
afterEach(() => useFolders());
const film = join(top, 'film');
mkdirSync(join(film, 'deep/er'), { recursive: true });
writeFileSync(join(film, 'greenlight.json'), '{"name":"A film","paths":{"areas":"places"},"site":{"port":9000}}');
const beside = join(top, 'beside.json');
writeFileSync(beside, '{"name":"Beside"}');

describe('the settings file', () => {
  it('is looked for from here upward', () => expect(findSettings({}, join(film, 'deep/er'))).toEqual({ file: join(film, 'greenlight.json'), root: film }));
  it('is named by the environment: the folder, or a file outside of it', () => {
    expect(findSettings({ GREENLIGHT_PRODUCTION: film }, top).root).toBe(film);
    expect(findSettings({ GREENLIGHT_PRODUCTION: film, GREENLIGHT_CONFIG: beside }, top)).toEqual({ file: beside, root: film });
  });
  it('that is not there is said, in words that help', () => {
    expect(() => findSettings({ GREENLIGHT_CONFIG: join(top, 'no.json') }, top)).toThrow('not there');
    expect(() => findSettings({}, top)).toThrow('GREENLIGHT_PRODUCTION');
  });
  it('may leave out everything', () => {
    expect(readSettings('{}', '/x/low-tide').production).toMatchObject({ name: 'low-tide', patron: 'the patron', port: 8791, readonly: false });
    expect(readSettings('{"site":{"port":"many"},"name":7}', '/x/low-tide').production).toMatchObject({ name: 'low-tide', port: 8791 });
    expect(() => readSettings('[]', '/x')).toThrow('one object');
  });
  it('gives the name, the port and the folders; the environment has the last word on the port', () => {
    expect(openProduction({ GREENLIGHT_PRODUCTION: film }, top)).toMatchObject({ name: 'A film', port: 9000 });
    expect([DIR.areas, DIR.stock]).toEqual(['places', DEFAULTS.stock]);
    expect(openProduction({ GREENLIGHT_PRODUCTION: film, GREENLIGHT_PORT: '9001' }, top).port).toBe(9001);
  });
});

describe('the folders', () => {
  it('stay inside the production', () => {
    useFolders({ areas: '../other', stock: 'C:/x', record: '/etc', output: 'a/../../b', intake: './brought/' });
    expect([DIR.areas, DIR.stock, DIR.record, DIR.output, DIR.intake]).toEqual([DEFAULTS.areas, DEFAULTS.stock, DEFAULTS.record, DEFAULTS.output, 'brought']);
  });
  it.each([{}, { areas: 'studio/slate', output: 'studio/output/slate', knowledge: 'books' }])('a place has one short name wherever it lies: %j', (given) => {
    useFolders(given);
    expect(short(`${DIR.areas}/harbour/quay`)).toBe('areas/harbour/quay');
    expect(short(`${DIR.output}/harbour/quay/a.png`)).toBe('areas/harbour/quay/a.png');
    expect(long('areas/harbour/quay')).toBe(`${DIR.areas}/harbour/quay`);
    expect(outputOf('areas/harbour/quay')).toBe(`${DIR.output}/harbour/quay`);
    expect([inAreas(`${DIR.areas}/harbour/quay`), inAreas(`${DIR.knowledge}/tides`)]).toEqual(['harbour/quay', undefined]);
    expect(long(short(`${DIR.knowledge}/tides/a.md`))).toBe(`${DIR.knowledge}/tides/a.md`);
  });
  it('a work is told as the crew names it', () => {
    expect(['harbour/quay', 'light/lamps', 'stock/fog', './studio/areas/harbour/quay/'].map((w) => workName(w, ['light'])))
      .toEqual(['areas/harbour/quay', 'departments/light/lamps', 'stock/fog', 'areas/harbour/quay']);
  });
  it('move the pages with them', () => {
    useFolders({ vision: 'film', departments: 'crew' });
    expect([pages.notes, pages.board]).toEqual(['film/notes.md', 'crew/production/open/board.md']);
  });
});

describe('what belongs to no area may lie beside the output of the areas', () => {
  it('hearts and the pictures of departments', () => {
    useFolders({ output: 'studio/output/areas', shared_output: 'studio/output' });
    expect(pages.heartCopies).toBe('studio/output/hearts');
    expect(outputOf('departments/light')).toBe('studio/output/departments/light');
    expect(short('studio/output/departments/light/a.png')).toBe('departments/light/a.png');
    expect(short('studio/output/areas/harbour/first-boat')).toBe('areas/harbour/first-boat');
  });
});
