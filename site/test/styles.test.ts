/**
 * How the style sheets stand together. Every rule is in a layer, and the order of the layers is said once, before any
 * sheet is read. What still breaks the other rules is listed in styles.open.json. That list only gets shorter: a new
 * breach fails, and so does a mended one that is still listed.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LAYERS, breaches } from './styles-breaches.ts';
import open from './styles.open.json' with { type: 'json' };

const SRC = resolve(import.meta.dirname, '..', 'src');
const read = (file: string) => readFileSync(join(SRC, file), 'utf8');
const ORDER = 'styles/layers.css';
const sheets = (readdirSync(SRC, { recursive: true }) as string[]).map((f) => f.replaceAll('\\', '/'))
  .filter((f) => f.endsWith('.css') && f !== ORDER).map((file) => ({ file, css: read(file) }));

describe('the style sheets', () => {
  it('have their layers ordered before any of them is read', () => {
    expect(read(ORDER)).toContain(`@layer ${LAYERS.join(', ')};`);
    expect(/^import\s[^;]*;/m.exec(read('main.tsx'))?.[0]).toBe(`import './${ORDER}';`);
  });

  it('break no rule that is not listed, and list none that is mended', () => {
    const found = breaches(sheets), listed = new Set<string>(open), now = new Set(found);
    expect({ new: found.filter((b) => !listed.has(b)), mended: open.filter((b) => !now.has(b)) }).toEqual({ new: [], mended: [] });
  });

  it('are read rightly', () => {
    const css = `@property --gap { syntax: '<length>'; }
      .loose { color: red; }
      @layer extra { .a.a, .b:not(.c, .d) { width: 1px !important; } }
      @layer pages { @media (hover: none) { .e { gap: 0; } } }`;
    expect(breaches([{ file: 'one.css', css }, { file: 'two.css', css: '@layer pages { .e { gap: 1px; } }' }])).toEqual([
      '!important: width of .a.a, .b:not(.c, .d) (one.css)',
      'a class doubled to win: .a.a (one.css)',
      'a class of several files: .e (one.css, two.css)',
      'a layer nobody ordered: extra (one.css)',
      'a registered name with no owner in it: --gap (one.css)',
      'a rule in no layer: .loose (one.css)',
    ]);
  });
});
