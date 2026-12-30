/** The folder of dailies: each film stands with the piece it is of, and without the setting nothing looks there. */
import { mkdtempSync, mkdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { programOf } from '../server/model/history/programs.ts';
import { assemble } from '../server/model/assemble.ts';
import { production, readSettings } from '../server/production.ts';
import { tie, type Called } from '../server/read/dailies.ts';
import { filmTree } from '../server/read/film-tree.ts';
import { looked } from '../server/read/looked.ts';
import { draftsOf } from '../server/read/play.ts';
import { PNG } from './fixture.ts';

const SHOWN = 'studio/dailies';
const roots: string[] = [];
afterEach(() => { production.extras = {}; for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true }); });
function film(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), 'greenlight-dailies-'));
  roots.push(root);
  let hour = 0;
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), text === 'png' ? PNG : text);
    hour += 3600;
    utimesSync(join(root, rel), 1_798_000_000 + hour, 1_798_000_000 + hour);
  }
  return root;
}
const called = (piece: string, more: Partial<Called> = {}): Called => ({ id: `harbour/${piece}`, area: 'harbour', piece, pages: () => '', where: [], ...more });

describe('which piece a film is of', () => {
  const of = (names: string[], ...all: Called[]) => Object.fromEntries([...tie(SHOWN, names, all)].map(([id, paths]) => [id, paths.map((p) => p.slice(SHOWN.length + 1))]));
  it('is told by its name', () => {
    expect(of(['harbour-boat-1.mp4', 'harbour-wet-boats-2.mp4', 'harbour-boatyard-1.mp4', 'market-boat-1.mp4', 'harbour-boat.txt'], called('boat')))
      .toEqual({ 'harbour/boat': ['harbour-boat-1.mp4', 'harbour-wet-boats-2.mp4'] });
  });
  it('the longer name goes before one that ends it', () => {
    expect(of(['harbour-first-boat-1.mp4', 'harbour-boat-1.mp4'], called('boat'), called('first-boat')))
      .toEqual({ 'harbour/boat': ['harbour-boat-1.mp4'], 'harbour/first-boat': ['harbour-first-boat-1.mp4'] });
  });
  it('or by a page of the piece that names it', () => {
    expect(of(['far-1.mp4'], called('boat'), called('pier', { pages: () => `the cut: \`${SHOWN}/far-1.mp4\`` }))).toEqual({ 'harbour/boat': [], 'harbour/pier': ['far-1.mp4'] });
  });
  it('and one that a piece holds already is nobody else\'s', () => {
    expect(of(['harbour-boat-1.mp4'], called('boat'), called('pier', { where: [`${SHOWN}/harbour-boat-*`] }))).toEqual({ 'harbour/boat': [], 'harbour/pier': ['harbour-boat-1.mp4'] });
  });
});

describe('with the areas\' own folders', () => {
  const files = { 'studio/areas/harbour/boat/idea.md': '# The boat', [`${SHOWN}/harbour-boat-1.mp4`]: 'one', [`${SHOWN}/harbour-boat-2.mp4`]: 'two' };
  const paths = (root: string) => assemble(root).sections[0].scenes[0].shots[0].media.map((m) => m.path);
  it('the piece shows its dailies', () => {
    const root = film(files);
    production.extras = { dailies: SHOWN };
    expect(paths(root)).toEqual([`${SHOWN}/harbour-boat-2.mp4`, `${SHOWN}/harbour-boat-1.mp4`]);
  });
  it('and none without the setting', async () => {
    const root = film(files);
    expect(paths(root)).toEqual([]);
    expect(filmTree(root).sections[0].scenes[0].shots[0].where).toHaveLength(2);
    expect((await looked(root)).files).toEqual([]);
  });
  it('they are looked for among what is new', async () => {
    const root = film(files);
    production.extras = { dailies: SHOWN };
    expect((await looked(root)).files.map((f) => f.path).sort()).toEqual([`${SHOWN}/harbour-boat-1.mp4`, `${SHOWN}/harbour-boat-2.mp4`]);
  });
});

describe('how a shot of a timeline was made', () => {
  const OWN = 'studio/output/harbour/boat';
  const timeline = JSON.stringify({ sections: [{ id: 'sea', name: 'Sea', scenes: [{ id: 'harbour', name: 'Harbour', seconds: 60, domain: 'harbour', shelf: [], shots: [
    { id: 'boat', name: 'The boat', seconds: 30, state: 'test', line: '', where: [OWN] },
    { id: 'raft', name: 'The raft', seconds: 30, state: 'shown', line: 'The first try. The one above took over from it.', where: [] },
  ] }] }] });
  const line = (files: Record<string, string>) => {
    const root = film({ 'studio/vision/timeline.json': timeline, ...files });
    production.extras = { dailies: SHOWN };
    return draftsOf(root, 'boat')!.drafts.map((d) => d.path.split('/').at(-1));
  };
  it('its dailies stand among its drafts, by the hour', () => {
    expect(line({ [`${OWN}/a.mp4`]: 'a', [`${SHOWN}/harbour-boat-1.mp4`]: '1', [`${OWN}/b.mp4`]: 'b', [`${OWN}/c.mp4`]: 'c' })).toEqual(['a.mp4', 'harbour-boat-1.mp4', 'b.mp4', 'c.mp4']);
  });
  it('with enough of them, the tests stay in the workshop', () => {
    const put = Object.fromEntries([1, 2, 3, 4].map((n) => [`${SHOWN}/harbour-boat-${n}.mp4`, `${n}`]));
    expect(line({ [`${OWN}/a.mp4`]: 'a', ...put })).toEqual([1, 2, 3, 4].map((n) => `harbour-boat-${n}.mp4`));
  });
  it('with few of its own, it begins with the try it took over from', () => {
    expect(line({ [`${SHOWN}/harbour-raft-1.mp4`]: 'r', [`${OWN}/a.mp4`]: 'a' })).toEqual(['harbour-raft-1.mp4', 'a.mp4']);
  });
});

describe('small rules', () => {
  it('the setting is a folder inside the production', () => {
    const of = (dailies: unknown) => readSettings(JSON.stringify({ site: { dailies } }), '/x').production.extras.dailies;
    expect([of('studio/dailies/'), of('')]).toEqual(['studio/dailies', undefined]);
    for (const wrong of ['../x', ['a']]) expect(() => of(wrong)).toThrow('site.dailies');
  });
  it('the program of a daily may stand on the page of any place', () => {
    const page = [{ place: 'harbour', text: 'The boat (`dailies/x/boat-1.mp4`; `boat.py`).' }, { place: 'harbour', text: 'The pier (`pier-1.mp4`; program `pier.py`).' }];
    const of = (loose?: string) => programOf(`${SHOWN}/pier-1.mp4`, page, (p) => p === 'studio/areas/harbour/pier.py', loose);
    expect([of(), of(SHOWN)]).toEqual([undefined, 'studio/areas/harbour/pier.py']);
  });
});
