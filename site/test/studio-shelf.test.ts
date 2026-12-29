import { afterAll, describe, expect, it } from 'vitest';
import { studioAnswer } from '../server/read/studio.ts';
import { callsOn, ownModules } from '../server/read/studio-calls.ts';
import { placeInFilm, sevenOf, thesisOf } from '../server/read/studio-thesis.ts';
import { fixture, PNG } from './fixture.ts';

describe('who calls on a part', () => {
  it('a program calls on a part by its place or by a module only it has', () => {
    const modules = ownModules('one-lamp', ['one_lamp.py', 'test.py', 'door.py'], ['door.py']);
    expect(modules).toEqual(['one_lamp']);
    expect([callsOn('from one_lamp import x', 'lens/one-lamp', modules), callsOn('D:/s/stock/lens/one-lamp/a', 'lens/one-lamp', []),
      callsOn('lens/one-lamps', 'lens/one-lamp', [])]).toEqual([true, true, false]);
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
  f.put('studio/stock/matter/wet-timber/card.md', '# Wet timber\n');
  f.put('studio/stock/matter/wet-timber/proof.png', PNG);
  f.put('studio/knowledge/rock/thesis.md', '# Rock: thesis\n\n## 1. The thesis\n**Stone holds.**\n');
  const get = (path: string) => studioAnswer(f.root, new URL(path, 'http://x')).body as any;

  it('the shelf', () => {
    const shelf = get('/api/studio/shelf');
    expect(shelf.parts[0]).toMatchObject({ id: 'matter/wet-timber', name: 'Wet timber', scenes: ['opening'] });
  });
  it('what we know', () => expect(get('/api/studio/know').fields).toMatchObject([{ name: 'Rock', claim: 'Stone holds.' }]));
});
