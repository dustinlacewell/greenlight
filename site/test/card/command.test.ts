/** What `greenlight card` makes of its words, and what others read of the line. */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { asWords } from '../../../card/command.ts';
import { troubleIn } from '../../../card/health.ts';
import { startOf, which } from '../../../card/which.ts';
import { cardLine } from '../../server/read/card-line.ts';
import { PYTHON } from './both.ts';
import { pause, TestLine, until } from './line.ts';

describe('the words of a command', () => {
  it('are parted as a shell parts them', () => {
    expect(asWords(`"C:/a b/python" 'x "y"' a\\ b c""d ""  -u`)).toEqual(['C:/a b/python', 'x "y"', 'a b', 'cd', '', '-u']);
    expect(asWords('"a\\"b\\c"')).toEqual(['a"b\\c']);
    expect(() => asWords('python "x')).toThrow('has no end');
  });
});

describe('the card', () => {
  it('is well, too hot, or gone', () => {
    expect(['60, 200.5, 9000, 24000', '84, 1, 1, 1', '85, 1, 1, 1', ''].map(troubleIn)).toEqual(['', '', 'The graphics card is too hot: 85 degrees.', 'The graphics card does not answer.']);
  });
});

describe('with a line', () => {
  let line: TestLine;
  afterEach(() => line.end(), 60_000);
  const begin = () => (line = new TestLine());
  const HOLDS = 'import time,os\nopen("works","w").close()\nwhile not os.path.exists("go"): time.sleep(.05)';

  it.runIf(process.platform === 'win32')('a batch file gets its arguments as they were typed', () => {
    begin();
    const show = line.write('show args.cmd', `@"${PYTHON}" "%~dp0show.py" %*\r\n`), args = ['a b', '100%', 'x&y', '"q"', 'c:\\d\\', '^', '%PATH%', '(1)', '!', 'a|b>c'];
    line.write('show.py', 'import sys,json\nprint(json.dumps(sys.argv[1:]))');
    expect(which('show args', process.env, line.top)?.toLowerCase()).toBe(show.toLowerCase());
    const { program, args: words, verbatim } = startOf(show, args, process.env);
    expect(JSON.parse(spawnSync(program, words, { encoding: 'utf8', windowsVerbatimArguments: verbatim, windowsHide: true }).stdout)).toEqual(args);
  });

  it('says what is missing', async () => {
    begin();
    const said = async (args: object) => (await line.card({ command: [], ...args } as never).ended);
    expect(await said({ does: 'run', who: 'light' })).toEqual({ code: 1, out: '', err: 'greenlight card run WHO "what" -- COMMAND\n' });
    expect((await said({ does: 'send', who: 'light', what: 'x' })).err).toBe('greenlight card send WHO "what" PROGRAM [FOLDER ...] -- [arguments of the program]\n');
  }, 60_000);

  it('the site sees who works and who waits', async () => {
    begin();
    const first = line.job('first', HOLDS);
    await until(() => line.read('works') || line.turn.programs?.length === 2, 'the first works');
    const second = line.job('second', 'pass', { behind: true });
    await until(() => second.said().err.includes('waiting for first'), 'the second waits');
    expect(cardLine(line.top, Date.now() / 1000)).toMatchObject([{ who: 'first', what: 'a still', since: expect.any(Number) }, { who: 'second', what: 'a still' }]);
    line.write('go', '');
    await Promise.all([first.ended, second.ended]);
    expect(cardLine(line.top, Date.now() / 1000)).toEqual([]);
  }, 60_000);

  it.runIf(process.platform === 'win32')('the command is ended with everything it started: the job goes on', async () => {
    begin();
    const first = line.job('first', `${HOLDS}\nopen("over","w").write("yes")`);
    await until(() => line.turn.programs?.length === 2, 'the job is named');
    spawnSync('taskkill', ['/T', '/F', '/PID', String(first.program.pid)], { windowsHide: true });
    await first.ended;
    await pause(500);
    expect((await line.status()).turn.who).toBe('first');
    line.write('go', '');
    await until(() => line.read('over'), 'the job came to its end');
    await until(async () => !(await line.status()).turn, 'the line is free');
  }, 60_000);

  describe.runIf(process.platform === 'win32')('and the older one, in Python, in one folder', () => {
    const OLD = { PYTHONPATH: join(import.meta.dirname, '../../../src'), PYTHONDONTWRITEBYTECODE: '1' };
    const old = (text: string) => line.start(PYTHON, ['-c', `import time,os\nfrom pathlib import Path\nfrom greenlight.queue.line import Line\nold=Line(Path(${JSON.stringify(line.place.folder)}))\n${text}`], OLD);

    it('the older one works: ours waits', async () => {
      begin();
      const theirs = old('with old.turn("old","x"):\n open("works","w").close()\n while not os.path.exists("go"): time.sleep(.05)\n open("order","a").write("old ")\n');
      await until(() => line.rows && spawnSync(process.execPath, ['-e', 'process.exit(require("fs").existsSync("works")?0:1)'], { cwd: line.top, windowsHide: true }).status === 0, 'the older one works');
      const ours = line.job('new', 'open("order","a").write("new ")');
      await until(() => ours.said().err.includes('the older line still works here'), 'ours waits');
      await pause(1000);
      line.write('go', '');
      expect([(await theirs.ended).code, (await ours.ended).code]).toEqual([0, 0]);
      expect(line.read('order')).toBe('old new ');
    }, 60_000);

    it('ours works: the older one waits', async () => {
      begin();
      mkdirSync(line.place.folder, { recursive: true });
      const ours = line.job('new', `${HOLDS}\nopen("order","a").write("new ")`);
      await until(() => line.turn.programs?.length === 2, 'ours works');
      const theirs = old('with old.turn("old","x"): open("order","a").write("old ")\n');
      await pause(2500);
      expect(line.read('order')).toBe('');
      line.write('go', '');
      expect((await ours.ended).code).toBe(0);
      expect((await theirs.ended).code).toBe(0);
      expect(line.read('order')).toBe('new old ');
    }, 60_000);
  });
});
