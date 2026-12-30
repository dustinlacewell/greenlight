/** The pages of a production, read from texts that lie on no disk. */
import { describe, expect, it } from 'vitest';
import { sources } from '../server/model/sources.ts';
import type { Reader } from '../server/read/reader.ts';
import { pages as at } from '../shared/folders.ts';

const held = (pages: Record<string, string>): Reader => ({
  text: (rel) => pages[rel] ?? '',
  list: (rel) => Object.keys(pages).filter((p) => p.startsWith(`${rel}/`)).map((p) => p.slice(rel.length + 1)).sort(),
  mtime: () => 7, size: (rel) => pages[rel]?.length, unread: [],
});
const tree = { title: 'Small', minutes: 0, sections: [], elements: [], next: [], bad: ['the tree has a hole'], editable: false };

describe('the pages of a production', () => {
  it('are all read from what is handed in, and what could not be read is told', () => {
    const r = held({
      [at.sent]: '- 2026-12-26 16:23 | `out/door.png` | 0b5cfa | Rough\n- broken line\n',
      [`${at.verdicts}/opening.md`]: '## Broken\nno fields\n',
      [`${at.lookbacks}/place.md`]: '# Look back\n\n- [ ] missing: a measure.\n',
      [at.hearts]: 'not a page of hearts',
    });
    const read = sources(r, tree, new Date(2026, 11, 26, 18));
    expect(read.timeline).toBe(tree);
    expect(read.sent.map((s) => s.file)).toEqual(['out/door.png']);
    expect(read.lookbacks).toMatchObject([{ name: 'place', mtime: 7 }]);
    expect(read.loved.size).toBe(0);
    expect(r.unread[0]).toBe('the tree has a hole');
    expect(r.unread.length).toBeGreaterThan(2);
  });
});
