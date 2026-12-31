/** Which production this is, and where its folders lie: found once, with a default for all that is left out. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { openProduction, SettingsRefused } from '../server/production.ts';
import { viewed } from './fixture.ts';
import { FOLDERS as DEFAULTS } from '../../core/formats/folders.ts';
import { DIR, inAreas, long, outputOf, pages, short, useFolders, workName } from '../shared/folders.ts';

const top = mkdtempSync(join(tmpdir(), 'greenlight-test-'));
afterAll(() => rmSync(top, { recursive: true, force: true }));
afterEach(() => useFolders());
const film = join(top, 'film');
mkdirSync(join(film, 'deep/er'), { recursive: true });
writeFileSync(join(film, 'greenlight.json'), '{"name":"A film","paths":{"areas":"places"},"site":{"port":9000}}');
const beside = join(top, 'beside.json');
writeFileSync(beside, '{"name":"Beside"}');

describe('the settings file', () => {
  it('is looked for from here upward, or lies where the environment names it', () => {
    expect(openProduction({}, join(film, 'deep/er')).name).toBe('A film');
    expect(openProduction({ GREENLIGHT_PRODUCTION: film, GREENLIGHT_CONFIG: beside }, top).name).toBe('Beside');
    expect(() => openProduction({}, top)).toThrow('No greenlight.json');
  });
  it('that is not there is said: the site takes no folder for a production by its name alone', () => {
    expect(() => openProduction({ GREENLIGHT_CONFIG: join(top, 'no.json') }, top)).toThrow(SettingsRefused);
    expect(() => openProduction({ GREENLIGHT_PRODUCTION: top }, top)).toThrow('missing or empty');
  });
  it('may leave out everything', () => {
    expect(viewed({})).toMatchObject({ name: 'x', patron: 'the patron', port: 8791, readonly: false });
    expect(() => viewed({ name: 7 })).toThrow('name in greenlight.json');
  });
  it('gives the name, the port and the folders; the environment has the last word on the port', () => {
    expect(openProduction({ GREENLIGHT_PRODUCTION: film }, top)).toMatchObject({ name: 'A film', port: 9000 });
    expect([DIR.areas, DIR.stock]).toEqual(['places', DEFAULTS.stock]);
    expect(openProduction({ GREENLIGHT_PRODUCTION: film, GREENLIGHT_PORT: '9001' }, top).port).toBe(9001);
  });
});

describe('the folders', () => {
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
