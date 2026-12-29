import { describe, expect, it } from 'vitest';
import { above, addressOf, fieldAt, frontAt, isFront, parseAt, pathOf, roomAt, searchAt, THESIS } from '../src/departments/address.ts';
import { stepsOf } from '../src/departments/Crumbs.tsx';
import { marked } from '../src/departments/found.ts';
import { blocksOf, cells } from '../src/departments/reading/blocks.ts';
import { inlineOf, wordsIn } from '../src/departments/reading/inline.ts';

const sound = { id: 'sound', digs: ['sea'] };

describe('addresses', () => {
  it('each page has one, and it leads back to the page', () => {
    for (const path of ['studio/departments/sound/techniques/how/to-ring.md', 'studio/departments/sound/journal.md', 'studio/departments/sound/handbook/b.md',
      'studio/departments/sound/checks/ear.md', 'studio/stock/sound/bell/card.md', 'studio/areas/market/sound/idea.md', 'studio/knowledge/sea/a/deep/cranes.md', 'studio/knowledge/light/a/x y.md']) {
      expect(pathOf(parseAt(addressOf(path, sound)!)), path).toBe(path);
    }
  });
  it('research stays with the department that digs there', () => {
    expect(addressOf('studio/knowledge/sea/a/x.md', sound)).toBe('/departments/sound/research/sea/a/x');
    expect(addressOf('studio/knowledge/light/a/x.md', sound)).toBe('/departments/research/light/a/x');
    expect(addressOf('studio/knowledge/thesis.md')).toBe(THESIS);
    expect(addressOf('studio/vision/notes.md', sound)).toBeUndefined();
  });
  it('reads what is no part as the first page', () => {
    expect(parseAt('/departments')).toEqual({ part: 'list', rest: '' });
    expect(parseAt('/departments/sound/nothing')).toEqual({ dept: 'sound', part: 'who', rest: '' });
    expect(parseAt('/departments/%zz').dept).toBe('%zz');
  });
  it('one step up', () => {
    expect(above(parseAt(roomAt('sound', 'thinking', 'journal')))).toBe('/departments/sound/thinking');
    expect(above(parseAt(fieldAt('sea', 'sound', 'a/x')))).toBe('/departments/sound/research/sea');
    expect(above(parseAt(fieldAt('sea')))).toBe('/departments/research');
    expect(above(parseAt(fieldAt('')))).toBe('/departments');
    expect(above(parseAt('/departments'))).toBeUndefined();
  });
  it('the front has an address of its own, for a phone', () => {
    expect([isFront(frontAt('sound')), isFront(roomAt('sound'))]).toEqual([true, false]);
    expect(parseAt(frontAt('sound'))).toEqual(parseAt(roomAt('sound')));
  });
  it('a search', () => expect([searchAt('a & b', 'sound'), searchAt('')]).toEqual(['/departments/sound?q=a%20%26%20b', '/departments']));
  it('the way to a page is named in words', () => {
    const room = { id: 'sound', name: 'Sound', fields: [{ id: 'sea', name: 'Sea', pages: 3 }] };
    expect(stepsOf(parseAt('/departments/sound/research/sea/a/x'), room, '').map((s) => s.name)).toEqual(['Departments', 'Sound', 'Research', 'Sea']);
    expect(stepsOf(parseAt('/departments/research/sea/a/x'), undefined, '', () => 'Sea').map((s) => s.name)).toEqual(['Departments', 'What we know', 'Sea']);
  });
});

describe('a page, read', () => {
  it('headings, lists in lists, numbers that go on, tables, code', () => {
    const kinds = blocksOf('# A\n\nOne\ntwo.\n\n3. x\n   - y\n4. z\n\n| a | b |\n|---|---|\n| `1|2` | 3 |\n\n```\n# no heading\n```\n> said').map((b) => b.t);
    expect(kinds).toEqual(['heading', 'text', 'list', 'table', 'code', 'quote']);
    expect(blocksOf('3. x\n   - y\n4. z')).toMatchObject([{ t: 'list', from: 3, items: [{ blocks: [{ t: 'text' }, { t: 'list' }] }, {}] }]);
    expect(cells('| `1|2` | a\\|b |')).toEqual(['`1|2`', 'a|b']);
  });
  it('words: heavy, links, and a path said by its title only where a page was found', () => {
    expect(wordsIn(inlineOf('**It** is *so*, [here](x.md).', new Set()))).toBe('It is so, here.');
    expect(inlineOf('`a/b` `c/d`', new Set(['a/b'])).map((i) => i.t)).toEqual(['named', 'plain', 'code']);
    expect(inlineOf('2 * 3 * 4 and snake_case_name', new Set())).toEqual([{ t: 'plain', text: '2 * 3 * 4 and snake_case_name' }]);
  });
  it('marks what was sought, the whole word of it', () => {
    expect(marked('The cranes sing.', ['crane']).filter((p) => p.hit).map((p) => p.text)).toEqual(['cranes']);
    expect(marked('a (b', ['(b']).map((p) => p.text).join('')).toBe('a (b');
  });
});
