/** Paths are led as the older Python led them, and the texts nobody opens are the same ones. */
import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type Disk, Leader, Living, silent, topPattern } from '../../../core/rules/living.ts';
import { Reach } from '../../../core/rules/reach.ts';
import { both, dice, python, PYTHON } from './both.ts';

const d = dice(11);
const TOPS = ['C:/film/low tide', '/film/low-tide'];
const WAYS = ['stock/fog/fog.py', 'stock/fog', 'stock/', 'stock/fog/%s.json', 'stock/{x}/fog.json', 'stock/lamp.py', 'stock/gone.py', 'stock/gone/x', 'cache/a.json', 'areas/quay/still.png',
  'areas/quay/raw/%s_clip/', 'areas/quay/new-%04d.png', 'areas/quay/raw/%s.py', 'stock/fog/../x.py', 'big/x.py', 'big/%s', 'output/film.mp4', 'STOCK/Lamp.PY', '', 'élan/ö.py', 'stock\\\\fog\\\\fog.py', 'stock/lamp.py.'];
const top = (t: string) => d.one([t, t, t.replaceAll('/', '\\'), t.replaceAll('/', '\\\\'), t.toUpperCase(), t.replace(/^C:/, '/c'), t.replace(/^C:/, '/mnt/c'), `${t}-old`, `${t}/`]);
const line = (t: string): string => {
  const way = d.one(WAYS), [a, b = 'x'] = way.split('/'), q = d.one(["'", '"']), name = d.one(['R', 'TOP', 'été', 'other']);
  return d.one([
    () => `A = ${q}${top(t)}/${way}${q}`, () => `${name} = ${q}${top(t)}/${q}`, () => `${name} = Path(${q}${t}${q})`, () => `B = ${name} + ${q}${way}${q}; C = 1`, () => `B = f${q}{${name}}${way}${q}`,
    () => `B = os.path.join(${name}, ${q}${a}${q}, '${b}')`, () => `B = ${name} / ${q}${a}${q} / '${b}'`, () => `open(${q}${way}${q})`, () => `sys.path.insert(0, ${q}${way}${q})`,
    () => `x = 1  # ${t}/${way}`, () => `"""${t}/${way}"""`, () => `from places import ${name}, X`, () => `def f(): '${t}/${way}'`, () => `if x: open("${t}/${way}")\nelse: "${t}/${way}"`,
    () => `x: "${t}/${way}"`, () => `f'{a["b"]:>{w}}' "${t}/${way}"`, () => `("${t}/${way}"\n  'more')  # ${way}`, () => `#include "${t}/${way}"`, () => `y = lambda: "${t}/${way}"`,
    () => `import fog, ${b.split('.')[0]}`, () => `glob('sun-*.cu'); open('%s.py' % n)`, () => 'x = (', () => '\t',
  ])();
};
const page = (t: string) => Array.from({ length: 1 + d.whole(8) }, () => line(t)).join(d.one(['\n', '\n', '\n', '\r\n']));
const FOLDERS = ['stock', 'stock/fog', 'areas', 'areas/quay', 'areas/quay/raw', 'cache', 'output', 'big', 'élan'], CODE_IN = ['stock/fog', 'areas/quay', 'big', 'stock', 'élan'];
const FILES = ['stock/fog/fog.py', 'stock/fog/fog.json', 'stock/lamp.py', 'areas/quay/still.png', 'big/x.py', 'élan/ö.py'];
const disk: Disk = {
  kind: (w) => { const way = w.toLowerCase().replace(/^\/+|\/+$/g, ''); return FOLDERS.includes(way) ? 'folder' : FILES.includes(way) ? 'file' : undefined; },
  hasCode: (w) => CODE_IN.includes(w), codeBelow: (w) => CODE_IN.includes(w) || w === 'areas', bring: (w, tree) => w !== 'big' && !(w === 'stock' && tree),
};
const DISK = `
class Disk:
    def kind(self, way):
        way = way.lower().strip('/')
        return 'folder' if way in ${JSON.stringify(FOLDERS)} else 'file' if way in ${JSON.stringify(FILES)} else None
    def has_code(self, way): return way in ${JSON.stringify(CODE_IN)}
    def code_below(self, way): return way in ${JSON.stringify([...CODE_IN, 'areas'])}
    def bring(self, way, tree): return way != 'big' and not (way == 'stock' and tree)`;

describe.skipIf(!both)('the same as the older Python', () => {
  it('leads the paths of 1800 pages', () => {
    const given = Array.from({ length: 1800 }, () => { const t = d.one(TOPS); return { top: t, before: page(t), text: page(t), python: d.whole(5) > 0 }; });
    const mine = given.map((g) => {
      const leader = new Leader(g.top, `${g.top}/cache/frozen/l'x`, new Living(['stock', 'areas', 'big', 'élan'], ['cache', 'output'], ['.show']), disk);
      leader.learn(g.before);
      const { text, refused } = leader.lead(g.text, g.python);
      return [text, refused];
    });
    const theirs = python<unknown[]>(`
import ast
from greenlight.core.living import Leader, Living
${DISK}
def one(g):
    if g['python']:
        try: ast.parse(g['text'])
        except SyntaxError: return None      # there the older one kept no comment apart
    leader = Leader(g['top'], g['top'] + "/cache/frozen/l'x", Living(['stock', 'areas', 'big', 'élan'], ['cache', 'output'], ['.show']), Disk())
    leader.learn(g['before'])
    return leader.lead(g['text'], g['python'])
out = [one(g) for g in given]`, given);
    for (const [i, g] of given.entries()) if (theirs[i]) expect(mine[i], JSON.stringify(g)).toEqual(theirs[i]);
    expect(theirs.filter(Boolean).length).toBeGreaterThan(400);
  });

  it('finds what 400 programs can reach', () => {
    const pages = ['stock/fog/fog.py', 'stock/fog/sun-1.cu', 'stock/lamp.py', 'areas/quay/lamp.py', 'stock/fog/__init__.py', 'areas/quay/x.py', 'gone.py'];
    const given = Array.from({ length: 400 }, () => ({ pages: d.some(3, () => ({ text: page(d.one(TOPS)), python: d.whole(4) > 0, folders: d.some(2, () => d.one(FOLDERS)) })) }));
    expect(given.map((g) => { const reach = new Reach(); for (const p of g.pages) reach.read(p.text, p.python, p.folders); return pages.filter((p) => reach.uses(p)); })).toEqual(python(`
from greenlight.core.reach import Reach
def one(g):
    reach = Reach()
    for p in g['pages']: reach.read(p['text'], p['python'], set(p['folders']))
    return [p for p in ${JSON.stringify(pages)} if reach.uses(p)]
out = [one(g) for g in given]`, given));
  });

  it('finds the comments and free standing texts of the programs that come with Python', () => {
    const lib = spawnSync(PYTHON, ['-c', 'import os; print(os.path.dirname(os.__file__), end="")'], { encoding: 'utf8', windowsHide: true }).stdout;
    const names = ['.', 'json', 'asyncio', 'ctypes', 'test', 'test/test_ast', 'test/tokenizedata'].flatMap((f) => { try { return readdirSync(join(lib, f)).filter((n) => n.endsWith('.py')).map((n) => `${lib}/${f}/${n}`); } catch { return []; } })
      .filter((_, i) => i % +(process.env.EVERY ?? 6) === 0);
    const theirs = python<([number, number][] | null)[]>(`
import ast, io, tokenize, warnings
warnings.simplefilter('ignore')
from greenlight.core.living import silent
def one(name):
    try: text = open(name, 'rb').read().decode('utf-8')
    except ValueError: return None
    try: ast.parse(text)
    except (SyntaxError, ValueError): return None      # what is no Python has no free standing texts; ours looks less closely
    if not text.isascii(): return None                 # the older one counted bytes here, where it meant signs
    return sorted(silent(text))
out = [one(name) for name in given]`, names);
    let compared = 0;
    for (const [i, name] of names.entries()) if (theirs[i]) {
      const text = readFileSync(name, 'utf8'); // the older one took a free standing text from the start of its line, with whatever stood before it
      const mine = silent(text).map(([a, b]) => [text[a] === '#' ? a : text.lastIndexOf('\n', a - 1) + 1, b]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      compared++;
      expect(mine, name).toEqual(theirs[i]);
    }
    expect(compared).toBeGreaterThan(50);
  }, 60_000);
});

describe('what stands alone in a page', () => {
  const found = (text: string) => silent(text).map(([a, b]) => text.slice(a, b));
  it('is a comment or a free standing text, and no text that is used', () => {
    expect(found('"""a"""\nx = "b"  # c\nif x: "d"; y: "e"\nfor i in "f": pass\n("g"\n "h")\nr"i"; b"j"; f"k"\n')).toEqual(['# c', '"""a"""', '"d"', '"g"\n "h"', 'r"i"']);
    expect(found('text = "é"; "ö"')).toEqual(['"ö"']);
    expect(found('x = (')).toEqual([]);
  });
  it('a folder whose name begins like the top is another one', () => expect(new RegExp(topPattern('/film'), 'iu').test('/film.old/x')).toBe(false));
});
