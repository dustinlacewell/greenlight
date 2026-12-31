/** A frozen copy that would read a living file is found: in the text of the program, or while it runs. */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearOldCopies, type From, freeze, type Frozen, MARK } from '../../../card/freeze.ts';
import { type Disk, Living } from '../../../core/rules/living.ts';
import { PYTHON } from './python.ts';
import { TestLine } from './line.ts';

describe('a copy', () => {
  let top: string, from: From, copy: Frozen;
  const t = () => top.replaceAll('\\', '/'), c = () => copy.folder.replaceAll('\\', '/');
  const write = (path: string, text = '# living\n') => { const full = join(top, path); mkdirSync(dirname(full), { recursive: true }); writeFileSync(full, text); };
  const inCopy = (path: string) => readFileSync(join(copy.folder, path), 'utf8');
  /** Freezes a program with this text, and gives the text it has in the copy. */
  const frozen = (text: string, ...folders: string[]): string => { write('areas/quay/draw.py', text); copy = freeze(from, 'light', 'areas/quay/draw.py', folders); return readFileSync(copy.program, 'utf8'); };

  beforeEach(() => {
    top = join(realpathSync.native(mkdtempSync(join(tmpdir(), 'greenlight-freeze-'))), 'low-tide');
    for (const path of ['stock/fog/fog.py', 'stock/fog/fog.json', 'stock/fog/deep/more.cuh', 'stock/lamp.py', 'areas/quay/draw.py', 'areas/quay/near.cu', 'engine/cu.py', 'cache/scratch.py']) write(path);
    for (const path of ['stock/fog/table.npy', 'areas/quay/raw/a_12.png', 'areas/quay/still.png', 'output/film.mp4']) write(path, 'x');
    from = { top, folder: join(top, 'cache/frozen'), living: new Living(['stock', 'areas', 'engine'], ['cache', 'output', 'engine/cu.py']), now: new Date() };
  });
  afterEach(() => rmSync(dirname(top), { recursive: true, force: true }));

  describe('is made', () => {
    it('of the folder of the program and the named ones, which keep their places', () => {
      frozen('import near\n', 'stock/fog');
      const there = readdirSync(copy.folder, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && e.name !== MARK).map((e) => join(e.parentPath, e.name).slice(copy.folder.length + 1).replaceAll('\\', '/'));
      expect(there.sort()).toEqual(['areas/quay/draw.py', 'areas/quay/near.cu', 'stock/fog/deep/more.cuh', 'stock/fog/fog.json', 'stock/fog/fog.py']);
    });
    it('once: a later change does not reach it', () => {
      frozen('first\n');
      write('areas/quay/draw.py', 'second\n');
      expect(readFileSync(copy.program, 'utf8')).toBe('first\n');
    });
    it('and says what stays behind or is only linked', () => {
      write('areas/quay/large.json', ' '.repeat(2_000_001));
      frozen(`A = "${t()}/stock/fog/fog.py"\n`);
      expect(copy.told.join(' ')).toMatch(/table\.npy.*large\.json/);
    });
    it('of nothing that is not there, and leaves nothing behind then', () => {
      for (const name of ['areas/quay/no.py', '../elsewhere.py', 'areas/quay']) expect(() => freeze(from, 'light', name), name).toThrow(/no program|does not lie in/);
      expect(() => freeze(from, 'light', 'areas/quay/near.cu', ['stock/smoke'])).toThrow('There is no folder stock/smoke');
      expect(readdirSync(from.folder)).toEqual([]);
    });
    it('with a name of its own, also twice in one second', () => {
      frozen('a\n');
      const first = copy.folder;
      frozen('b\n');
      expect(copy.folder).not.toBe(first);
    });
    it('and goes after two weeks; what another tool keeps there stays', () => {
      frozen('new\n');
      const long = Date.now() / 1000 - 15 * 86_400;
      for (const [folder, name] of [['old', MARK], ['of-another-tool', 'page.py']]) { write(`cache/frozen/${folder}/${name}`); utimesSync(join(from.folder, folder, name), long, long); utimesSync(join(from.folder, folder), long, long); }
      clearOldCopies(from.folder, new Date());
      expect([join(from.folder, 'old'), copy.folder, join(from.folder, 'of-another-tool')].map((f) => existsSync(f))).toEqual([false, true, true]);
    });
    it('byte for byte, whatever writing a page is in', () => {
      const bytes = Buffer.concat([Buffer.from(`# caf`), Buffer.from([0xe9, 0x0d, 0x0a]), Buffer.from(`A = '${t()}/stock/lamp.py'\r\n`)]);
      writeFileSync(join(top, 'areas/quay/draw.py'), bytes);
      copy = freeze(from, 'light', 'areas/quay/draw.py');
      expect(readFileSync(copy.program)).toEqual(Buffer.concat([bytes.subarray(0, 8), Buffer.from(`A = '${c()}/stock/lamp.py'\r\n`)]));
    });
  });

  describe('leads', () => {
    /** `before` stands in the program, {t} for the top; `after` in the copy, {c} for the copy. */
    const led = (before: string, after: string, ...brought: string[]) => {
      const text = frozen(`${before.replaceAll('{t}', t())}\n`);
      expect(copy.refused, before).toEqual([]);
      expect(text).toBe(`${after.replaceAll('{c}', c()).replaceAll('{t}', t())}\n`);
      for (const name of brought) expect(statSync(join(copy.folder, name)).isFile(), name).toBe(true);
    };
    const stays = (words: string) => led(words, words);
    const refused = (words: string, why: string) => {
      frozen(`${words.replaceAll('{t}', t())}\n`);
      expect(copy.refused, words).toHaveLength(1);
      expect(copy.refused[0].refusal[2]).toContain(why);
    };

    it('full paths', () => {
      led("A = '{t}/stock/fog/fog.py'", "A = '{c}/stock/fog/fog.py'", 'stock/fog/fog.py', 'stock/fog/fog.json', 'stock/fog/table.npy');
      led("A = '{t}/stock/fog'", "A = '{c}/stock/fog'", 'stock/fog/deep/more.cuh');
      led("A = '{t}/stock/'", "A = '{c}/stock/'", 'stock/lamp.py', 'stock/fog/deep/more.cuh');
      led("open('{t}/stock/fog/%s.json' % x)", "open('{c}/stock/fog/%s.json' % x)", 'stock/fog/fog.json');
      led("open(f'{t}/stock/{x}/fog.json')", "open(f'{c}/stock/{x}/fog.json')", 'stock/fog/fog.json');
    });
    it('a page that came along', () => {
      write('stock/fog/fog.py', `B = '${t()}/stock/lamp.py'\n`);
      led("A = '{t}/stock/fog/fog.py'", "A = '{c}/stock/fog/fog.py'", 'stock/lamp.py');
      expect(inCopy('stock/fog/fog.py')).toBe(`B = '${c()}/stock/lamp.py'\n`);
      write('areas/quay/near.cu', `#include "${t()}/stock/fog/deep/more.cuh"\n`);
      frozen("build('near.cu')\n");
      expect(inCopy('areas/quay/near.cu')).toBe(`#include "${c()}/stock/fog/deep/more.cuh"\n`);
    });
    it('and judges no page that nobody uses', () => {
      write('areas/quay/sketch.py', `open('${t()}/stock/gone.py')\n`);
      stays('import near');
      frozen('import sketch\n');
      expect(copy.refused[0].page).toBe('areas/quay/sketch.py');
      stays("open('no-%d.py' % process)");
      frozen("exec(open(here + '/%s.py' % name).read())\n");
      expect(copy.refused[0].page).toBe('areas/quay/sketch.py');
    });
    it('paths put together from the top', () => {
      const root = "R = '{t}/'\n";
      led(`${root}A = R + 'stock/lamp.py'`, `${root}A = '{c}/' + 'stock/lamp.py'`, 'stock/lamp.py');
      led(`${root}A = f'{R}stock/lamp.py'`, `${root}A = f'{c}/stock/lamp.py'`);
      led(`${root}A = os.path.join(R, 'stock', 'lamp.py')`, `${root}A = os.path.join('{c}/', 'stock', 'lamp.py')`);
      led("R = Path('{t}')\nA = R / 'stock' / 'lamp.py'", `R = Path('{t}')\nA = __import__("pathlib").Path('{c}/') / 'stock' / 'lamp.py'`);
      led(`${root}A = R + 'cache/x.json'`, `${root}A = R + 'cache/x.json'`);
    });
    it('a name for the top from another page', () => {
      write('areas/quay/places.py', `R = '${t()}/'\n`);
      led("from places import R, X\nA = R + 'stock/lamp.py'", "from places import R, X\nA = '{c}/' + 'stock/lamp.py'", 'stock/lamp.py');
      stays("R = 'https://'\nA = R + 'stock/lamp.py'");
    });
    it('paths from the folder the job starts in', () => {
      led("open('stock/lamp.py')", "open('{c}/stock/lamp.py')", 'stock/lamp.py');
      led("sys.path.insert(0, 'stock/fog')", "sys.path.insert(0, '{c}/stock/fog')", 'stock/fog/fog.py');
      stays("open('notes.json')");
      stays("open('cache/notes.json')");
    });
    it('no results, and nothing that nobody changes', () => {
      for (const way of ['areas/quay/raw/%s_clip/', 'areas/quay/raw/', 'areas/quay/raw', 'areas/quay/still.png', 'areas/quay/new-%04d.png', 'areas/quay/new.png', 'stock/fog/table.npy', 'engine/cu.py', 'cache/anything.json', 'output/film.mp4', '']) stays(`O = '{t}/${way}'`);
    });
    it('and refuses what can not be led', () => {
      refused("open('{t}/stock/fog/../../areas/%s' % n)", '..');
      refused("open('{t}/areas/quay/no.txt')", 'no such file');
      refused("O = '{t}/engine/not-there/%s/'", 'no such folder');
      refused("O = '{t}/areas/quay/raw/%s.py'", 'no such file');
      refused("O = '{t}/areas/quay/raw/x/'; B = '{t}/areas/quay/raw/'", 'no such folder');
      refused("O = '{t}/areas/quay/still.png'; t = open('{t}/areas/quay/%s/../rule.json')", '..');
      from = { ...from, tree: { files: 1, bytes: 99 } };
      write('stock/fog/deep/other.cuh');
      rmSync(join(top, 'stock/lamp.py'));
      refused("O = '{t}/stock/'", 'too much');
    });
    it('no words that nobody opens', () => stays('"""Look at {t}/stock/gone.py"""\nx = 1   # see {t}/stock/gone/too.py'));
    it('and no folder whose name only begins like the top', () => stays("A = '{t}-old/stock/lamp.py'"));
    it.runIf(process.platform === 'win32')('the top in other writings', () => {
      const [drive, rest] = [t()[0].toLowerCase(), t().slice(3)];
      for (const written of [`${drive}:/${rest}`, t().replaceAll('/', '\\\\'), t().replaceAll('/', '\\'), `/${drive}/${rest}`, t().toUpperCase()]) expect(frozen(`A = r'${written}/stock/lamp.py'\n`), written).toBe(`A = r'${c()}/stock/lamp.py'\n`);
    });
  });
});

describe('what is living', () => {
  const disk: Disk = { kind: (way) => (way.includes('.') ? 'file' : 'folder'), hasCode: () => true, codeBelow: () => true, bring: () => false };
  it('is everything, unless it is named', () => {
    const rule = new Living([], ['cache', 'greenlight.json']);
    expect(['x/y.py', 'cache/x.py', 'cached/x.py', 'greenlight.json', 'Cache'].map((way) => rule.isLiving(way))).toEqual([true, false, true, false, false]);
    expect(new Living(['studio/stock'], []).isLiving('studio')).toBe(true);
  });
  it('and refused when it is too much to bring', () => {
    const rule = new Living([], []);
    expect([rule.judge('a/b', disk)[0], rule.judge('a/b.py', disk)[0], rule.judge('a/b.png', disk)[0]]).toEqual([rule.judge('a/b', disk)[0], rule.judge('a/b', disk)[0], new Living(['x'], []).judge('a/b.py', disk)[0]]);
    expect(rule.judge('a/b', disk)[1]).toContain('too much');
  });
  it('a production may name more endings', () => expect(new Living([], [], ['.show']).isCode('x.show')).toBe(true));
});

describe('`card send`', () => {
  let line: TestLine;
  const NAME = 'studio/areas/quay/draw.py', THROUGH = `"${PYTHON.replaceAll('\\', '/')}"`;
  const send = (text: string, more: object = {}, env = {}) => { line.write(NAME, text); return line.card({ does: 'send', who: 'light', what: 'one still', program: NAME, command: [], through: THROUGH, ...more }, env).ended; };
  beforeEach(() => {
    line = new TestLine();
    line.write('studio/areas/quay/near.py', 'word = "frozen"\n');
    line.write('studio/areas/quay/notes.json', '{}');
  });
  afterEach(() => line.end(), 60_000);

  it('runs from the copy', async () => {
    const { code, out, err } = await send('import sys, near, pathlib\npathlib.Path(sys.argv[1]).write_text(f"{near.word} {__file__}")\n', { command: [join(line.top, 'out.txt')] });
    expect([code, err]).toEqual([0, '']);
    expect(line.read('out.txt')).toBe(`frozen ${join(line.top, out.trim().replace('copy: ', ''), NAME)}`);
  }, 60_000);
  it('notes a path that was put together while it ran, also by a program that the job starts', async () => {
    const { err } = await send('import os,sys,subprocess\nt = "/".join(["studio", "areas", "quay"])\nopen(t + "/notes.json").read()\nopen(t + "/out.json", "w")\nopen(__file__)\nsubprocess.run([sys.executable, "-c", "open(\'/\'.join([\'studio\', \'areas\', \'quay\', \'near.py\']))"])\n');
    expect(err).toBe('It read a living file while it ran: studio/areas/quay/near.py\nIt read a living file while it ran: studio/areas/quay/notes.json\n');
  }, 60_000);
  it('refuses what leads back, unless the maker says why', async () => {
    const text = `if 0: open("${line.top.replaceAll('\\', '/')}/studio/areas/quay/../x.json")\n`;
    const no = await send(text, { onlyLook: true }), yes = await send(text, { onlyLook: true, livingOk: 'never runs' });
    expect([no.code, no.out, yes.code]).toEqual([1, '', 0]);
    expect(no.err).toMatch(/^These lines lead back to living code:\n {2}studio\/areas\/quay\/draw\.py:1: .*\nNot sent\. /);
    expect(yes.out).toMatch(/^copy: cache\/greenlight\/frozen\/light-/);
    expect(line.rows).toEqual([]);
  }, 60_000);
  it('refuses living code in PYTHONPATH', async () => {
    const env = { PYTHONPATH: join(line.top, 'studio/areas') };
    expect((await send('', { onlyLook: true }, env)).err).toContain('Not sent: PYTHONPATH names living code');
    line.write('greenlight.json', JSON.stringify({ name: 'Low tide', queue: { may_read_living: ['studio/areas'] } }));
    expect((await send('', { onlyLook: true }, env)).code).toBe(0);
  }, 60_000);
});
