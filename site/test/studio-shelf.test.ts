import { afterAll, describe, expect, it } from 'vitest';
import { studioAnswer } from '../server/read/studio.ts';
import { callsOn, keepingOf, lovedThings, ownModules } from '../server/read/studio-loved.ts';
import { contrast, lastStill } from '../server/read/studio-still.ts';
import { placeInFilm, sevenOf, thesisOf } from '../server/read/studio-thesis.ts';
import { fixture, PNG } from './fixture.ts';

describe('what they loved', () => {
  const v = (title: string, when: string, path?: string, grade = 'loved') => ({ title, when, file: path, grade, kind: 'garden' });
  it('one for each thing, the newest word first, only our own', () => {
    const got = lovedThings([v('ROPE with patches', '2026-12-25', 'a.mp4'), v('ROPE: two', '2026-12-26', 'b.mp4'), v('Outside film', '2026-12-26'),
      v('A wall', '2026-12-24', 'w.png'), v('Refused', '2026-12-26', 'r.png', 'refused')]);
    expect(got.map((l) => [l.name, l.file])).toEqual([['ROPE', 'b.mp4'], ['A wall', 'w.png']]);
  });
  it('kept when a card names it and has its proof', () => {
    const part = (proven: boolean) => ({ id: 'light/buoy', proven, text: '---\nloved: Buoy close-up\n---\n' });
    expect([keepingOf('Buoy close-up', [part(true)]).state, keepingOf('Buoy close-up', [part(false)]).state, keepingOf('Buoy', [part(true)]).state])
      .toEqual(['kept', 'being kept', 'not kept yet']);
  });
  it('a program calls on a part by its place or by a module only it has', () => {
    const modules = ownModules('one-lamp', ['one_lamp.py', 'test.py', 'door.py'], ['door.py']);
    expect(modules).toEqual(['one_lamp']);
    expect([callsOn('from one_lamp import x', 'lens/one-lamp', modules), callsOn('D:/s/stock/lens/one-lamp/a', 'lens/one-lamp', []),
      callsOn('lens/one-lamps', 'lens/one-lamp', [])]).toEqual([true, true, false]);
  });
  it('a sheet is shown by its last still, a picture as it is', () => {
    const sheet = (gutter: boolean) => Uint8Array.from({ length: 100 * 100 }, (_, i) => (gutter && Math.floor(i / 100) >= 49 && Math.floor(i / 100) < 51 ? 0 : 120));
    expect(lastStill(sheet(true), 100, 100)).toEqual({ x: 0, y: 0.51, w: 1, h: 0.49 });
    expect(lastStill(sheet(false), 100, 100)).toBeUndefined();
    expect(contrast(Uint8Array.from([0, 0]))).toBeLessThan(contrast(Uint8Array.from([0, 200])));
  });
});

describe('what we know', () => {
  const whole = '# Seven fields\n\n## 1. The answers\n\n| Pier | Sees | A wall |\n|---|---|---|\n| **Market** | A front. | A pattern. |\n| **Water** | Waves. | None. |\n\n## 2. The claim\n**All is held.**\n';
  it('the table and the claim, found by the words of their headings', () => {
    expect(sevenOf(whole, ['market-and-trade'])).toEqual({
      title: 'Seven fields', columns: ['Sees', 'A wall'], claim: 'All is held.',
      halls: [{ name: 'Market', field: 'market-and-trade', cells: ['A front.', 'A pattern.'] }, { name: 'Water', field: undefined, cells: ['Waves.', 'None.'] }],
    });
  });
  it('a thesis: its claim, bold or first, and what one would see', () => {
    const page = '## What somebody who knows nothing would see\n- **It is held.** Still.\n\n## 1. The thesis\nAll falls.\n\nMore.\n';
    expect(thesisOf(page)).toEqual({ claim: 'All falls.', seen: [{ bold: 'It is held.', rest: 'Still.' }] });
  });
  it('fields stand in the order of the film', () => {
    const film = [{ id: 'stone', scenes: [{ id: 'opening', domain: 'opening' }] }, { id: 'way', scenes: [{ id: 'harbour', domain: 'harbour' }, { id: 'market', domain: 'market' }] }];
    expect(['market-and-trade', 'stone', 'harbour', 'music'].map((f) => placeInFilm(f, film))).toEqual([2, 0, 1, 3]);
  });
});

describe('the pages of the studio, answered', () => {
  const f = fixture();
  afterAll(() => f.remove());
  f.put('studio/departments/matter/department.md', '# Matter\n\n**Its question:** What is it made of?\n');
  f.put('studio/departments/matter/work.md', '# Work\n- areas/opening/stone | the stone\n');
  f.put('studio/output/opening/stone/a.png', PNG);
  f.put('studio/areas/opening/stone/stone.md', '# The stone\n\nimport stock/matter/wet-timber\n');
  f.put('studio/areas/opening/stone/s.py', 'open("studio/stock/matter/wet-timber/x")\n');
  f.put('studio/stock/matter/wet-timber/card.md', '---\nloved: A door\n---\n# Wet timber\n');
  f.put('studio/stock/matter/wet-timber/proof.png', PNG);
  f.put('studio/verdicts/opening.md', '# V\n\n## A door\n- **the work:** `studio/output/opening/stone/a.png`\n- **words:** "yes" (2026-12-26)\n- **verdict:** loved\n');
  f.put('studio/knowledge/rock/thesis.md', '# Rock: thesis\n\n## 1. The thesis\n**Stone holds.**\n');
  const get = (path: string) => studioAnswer(f.root, new URL(path, 'http://x')).body as any;

  it('the shelf', () => {
    const shelf = get('/api/studio/shelf');
    expect(shelf.loved).toMatchObject([{ name: 'A door', state: 'kept', scene: 'opening' }]);
    expect(shelf.parts[0]).toMatchObject({ id: 'matter/wet-timber', name: 'Wet timber', scenes: ['opening'] });
  });
  it('what we know', () => expect(get('/api/studio/know').fields).toMatchObject([{ name: 'Rock', claim: 'Stone holds.' }]));
});
