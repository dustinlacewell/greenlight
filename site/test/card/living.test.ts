/** Where the paths of a frozen program lead, what it can reach, and which texts of it nobody opens. */
import { describe, expect, it } from 'vitest';
import { type Disk, Leader, Living, silent, topPattern } from '../../../core/rules/living.ts';
import { Reach } from '../../../core/rules/reach.ts';
import { dice } from '../dice.ts';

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
const lines = (of: unknown[]): string => `${of.map((one) => JSON.stringify(one)).join('\n')}\n`;

/** Kept in recorded/. Where a change is meant, `npx vitest run test/card/living.test.ts -u` writes it anew: read its difference. */
describe('as it was recorded', () => {
  it('leads the paths of 100 pages', async () => {
    await expect(lines(Array.from({ length: 100 }, () => {
      const t = d.one(TOPS), [before, text, python] = [page(t), page(t), d.whole(5) > 0];
      const leader = new Leader(t, `${t}/cache/frozen/l'x`, new Living(['stock', 'areas', 'big', 'élan'], ['cache', 'output'], ['.show']), disk);
      leader.learn(before);
      const led = leader.lead(text, python);
      return { python, before, text, led: led.text, refused: led.refused };
    }))).toMatchFileSnapshot('recorded/led.jsonl');
  });

  it('finds what 60 programs can reach', async () => {
    const pages = ['stock/fog/fog.py', 'stock/fog/sun-1.cu', 'stock/lamp.py', 'areas/quay/lamp.py', 'stock/fog/__init__.py', 'areas/quay/x.py', 'gone.py'];
    await expect(lines(Array.from({ length: 60 }, () => {
      const read = d.some(3, () => ({ text: page(d.one(TOPS)), python: d.whole(4) > 0, folders: d.some(2, () => d.one(FOLDERS)) }));
      const reach = new Reach();
      for (const p of read) reach.read(p.text, p.python, p.folders);
      return { read, uses: pages.filter((p) => reach.uses(p)) };
    }))).toMatchFileSnapshot('recorded/reached.jsonl');
  });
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
