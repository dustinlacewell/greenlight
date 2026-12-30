/**
 * What a colour says (colour.md). Every colour stands in one table, src/styles/colour.css, under the name of what it
 * means; the words can be read on their grounds; and the four verdicts are told apart at 8 px, with weak red and green too.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Markdown } from '../src/ui/Markdown.tsx';

const SRC = resolve(import.meta.dirname, '..', 'src');
const TABLE = join(SRC, 'styles', 'colour.css');
const files = (kind: RegExp) => (readdirSync(SRC, { recursive: true }) as string[]).filter((f) => kind.test(f)).map((f) => join(SRC, f));
const bare = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const rules = files(/\.css$/).filter((f) => f !== TABLE).map((f) => ({ f, css: bare(readFileSync(f, 'utf8')) }));
const table = Object.fromEntries([...bare(readFileSync(TABLE, 'utf8')).matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));

const RAW = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/gi;
const NAMED = /:[^;{}]*?(?<![\w-])(white|black|red|green|blue|yellow|gold|orange|amber|gr[ae]y|silver|pink|purple|violet|brown|crimson|salmon|tomato|lime|cyan|teal|navy)(?![\w-])/gi;

type Lab = [number, number, number];
type Three = number[];
const SEEN: Record<string, number[][] | undefined> = {
  all: undefined, // Machado, Oliveira and Fernandes 2009: no green, no red, and both weak
  deuteranopia: [[.367322, .860646, -.227968], [.280085, .672501, .047413], [-.011820, .042940, .968881]],
  protanopia: [[.152286, 1.052583, -.204868], [.114503, .786281, .099216], [-.003882, -.048116, 1.051998]],
  weakGreen: [[.498864, .674741, -.173604], [.205199, .754872, .039929], [-.011131, .030969, .980162]],
  weakRed: [[.385450, .769005, -.154455], [.100526, .829802, .069673], [-.007442, -.022190, 1.029632]],
};
const times = (m: number[][], v: Three) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const linear = (hex: string): Three => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4));
const light = (hex: string) => { const [r, g, b] = linear(hex); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a: string, b: string) => { const [y, x] = [light(a), light(b)].sort((p, q) => p - q); return (x + .05) / (y + .05); };
function lab(hex: string, seen?: number[][]): Lab {
  const l = seen ? times(seen, linear(hex)).map((c) => Math.min(1, Math.max(0, c))) : linear(hex);
  const xyz = times([[.4124564, .3575761, .1804375], [.2126729, .7151522, .0721750], [.0193339, .1191920, .9503041]], l);
  const [x, y, z] = xyz.map((v, i) => v / [.95047, 1, 1.08883][i]).map((t) => (t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116));
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
/** What half of all people just see as different, for a sign of 8 px on a phone in the hand (Stone, Szafir and Setlur 2014). */
const JUST_SEEN = [[10.16, 1.5], [10.68, 3.08], [10.70, 5.74]].map(([a, b]) => .5 * (a + b / .25));
const apart = (a: string, b: string, seen?: number[][]) => {
  const [p, q] = [lab(a, seen), lab(b, seen)];
  return Math.hypot(...p.map((v, i) => (v - q[i]) / JUST_SEEN[i]));
};

describe('one table of colours', () => {
  it('no rule names a colour of its own', () => {
    expect(rules.length).toBeGreaterThan(20);
    const own = rules.flatMap(({ f, css }) => [...(css.match(RAW) ?? []), ...[...css.matchAll(NAMED)].map((m) => m[1])].map((c) => `${f}: ${c}`));
    expect(own).toEqual([]);
  });
  it('no part of a page names one either', () => {
    const own = files(/\.tsx$/).flatMap((f) => (readFileSync(f, 'utf8').match(/['"`]#[0-9a-f]{3,8}['"`]|\brgba?\(/gi) ?? []).map((c) => `${f}: ${c}`));
    expect(own).toEqual([]);
  });
  it('every name a rule uses for a colour stands in the table, and the accent is gone', () => {
    const made = new Set([...Object.keys(table), ...rules.flatMap(({ css }) => [...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]))]);
    const inPages = files(/\.tsx?$/).map((f) => readFileSync(f, 'utf8')).join('\n');
    const lost = rules.flatMap(({ f, css }) => [...css.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]).filter((n) => !made.has(n) && !inPages.includes(n)).map((n) => `${f}: ${n}`));
    expect(lost).toEqual([]);
    expect(rules.filter(({ css }) => css.includes('--accent'))).toEqual([]);
  });
});

describe('what a colour says is seen', () => {
  const VERDICTS = ['--v-loved', '--v-liked', '--v-mixed', '--v-refused'];
  const GROUNDS = ['--bg', '--panel', '--main', '--raised', '--high'];
  it.each(['--needs', '--press', '--alive', '--text', '--dim', ...VERDICTS])('%s is read on every ground, at least 4.5 to 1', (name) => {
    for (const ground of GROUNDS) expect(contrast(table[name], table[ground]), ground).toBeGreaterThanOrEqual(4.5);
  });
  const PACES = ['--pace-on', '--pace-under', '--pace-over'];
  it.each(PACES)('%s is read as a small word', (name) => {
    for (const ground of ['--panel', '--raised', '--slab']) expect(contrast(table[name], table[ground]), ground).toBeGreaterThanOrEqual(4.5);
  });
  it('the three paces differ in lightness alone', () => {
    const [over, on, under] = PACES.map((p) => lab(table[p])[0]).sort((a, b) => a - b);
    expect(on - over).toBeGreaterThanOrEqual(8);
    expect(under - on).toBeGreaterThanOrEqual(8);
  });
  it('what stands on gold and on light grey is read', () => {
    expect(contrast(table['--ink'], table['--needs'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(table['--ink'], table['--text'])).toBeGreaterThanOrEqual(4.5);
  });
  it('every two verdicts are told apart at 8 px, by weak red and weak green too', () => {
    for (const [i, a] of VERDICTS.entries()) for (const b of VERDICTS.slice(i + 1)) for (const [who, seen] of Object.entries(SEEN)) {
      expect(apart(table[a], table[b], seen), `${a} and ${b}, ${who}`).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('a line of a page', () => {
  const html = (text: string, own?: boolean) => renderToStaticMarkup(createElement(Markdown, { text, own }));
  it('a single line break is a space', () => {
    expect(html('One line,\nand the rest of it.\n\nAnother.')).toBe('<div class="md"><p>One line, and the rest of it.</p><p>Another.</p></div>');
  });
  it('an item takes its own second line, and the next item starts anew', () => {
    const out = html('- one\n  goes on\n- two\n# Head\nwords');
    expect(out.match(/<p/g)).toHaveLength(3);
    expect(out).toContain('one goes on</p>');
    expect(out).toContain('<h4>Head</h4><p>words</p>');
  });
  it('code inside bold, slanted words and an address keep their form', () => {
    expect(html('**`a.md` gets it:** what *is* 2 * 3 * 4')).toContain('<b><code>a.md</code> gets it:</b> what <em>is</em> 2 * 3 * 4');
    expect(html('**https://example.com/a_(b)**')).toContain('href="https://example.com/a_(b)" target="_blank" rel="noopener noreferrer">https://example.com/a_(b)</a></b>');
  });
  it('a quote is one block, and the words after it stand outside', () => {
    expect(html('> One.\n>\n> *Two.*\n\nAfter.', true))
      .toBe('<div class="md"><blockquote><div class="md"><p>One.</p><p><em>Two.</em></p></div></blockquote><p>After.</p></div>');
  });
  it('a line break of the patron stays', () => {
    expect(html('One.\nTwo.', true)).toBe('<div class="md"><p>One.</p><p>Two.</p></div>');
  });
});
