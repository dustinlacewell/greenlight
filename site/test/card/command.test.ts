/** What `greenlight card` makes of its words, and what others read of the line. */
import { spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import { asWords } from '../../../card/command.ts';
import { troubleIn } from '../../../card/health.ts';
import { startOf, which } from '../../../card/which.ts';
import { cardLine } from '../../server/read/card-line.ts';
import { PYTHON } from './python.ts';
import { TestLine, until } from './line.ts';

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

const LONG = 90_000;
describe('with a line', () => {
  let line: TestLine;
  afterEach(() => line.end(), LONG);
  const begin = () => (line = new TestLine());
  const HOLDS = 'import time,os\nopen("works","w").write("yes")\nwhile not os.path.exists("go"): time.sleep(.05)';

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
  }, LONG);

  it('the seconds that a maker says: `--quick`, or GREENLIGHT_QUICK where it can not be typed', async () => {
    begin();
    const first = line.job('first', HOLDS);
    await until(() => line.read('works'), 'the first works');
    const [slow, quick] = [line.job('slow', 'pass', { quick: '100' }), line.job('quick', 'pass', {}, { GREENLIGHT_QUICK: '10' })];
    await until(() => line.waiting.length === 2, 'both wait');
    expect(cardLine(line.top, Date.now()).map((t) => [t.who, t.class])).toEqual([['first', 'ordinary'], ['quick', 'quick'], ['slow', 'ordinary']]);
    line.write('go', '');
    await Promise.all([first.ended, slow.ended, quick.ended]);
  }, LONG);

  it('the first in the line sleeps: it is stepped over', async () => {
    begin();
    const sleeps = line.python(`import time\nfrom greenlight_card import line, _Ticket\nt=_Ticket(line().tickets,"quick",dict(who="sleeps",what="x",came=time.time()))\ntime.sleep(600)`);
    await until(() => line.waiting.includes('sleeps'), 'it stands there');
    expect((await line.job('next', 'pass').ended).code).toBe(0);
    expect(line.waiting).toEqual(['sleeps']);
    sleeps.program.kill('SIGKILL');
    await until(() => !line.waiting.length, 'nobody waits');
  }, LONG);

  it('a page and a ticket of the older line, whose program still runs: ours waits until it has ended', async () => {
    begin();
    const old = line.start(process.execPath, ['-e', 'setInterval(()=>{},1000)']);
    line.write('cache/greenlight/queue/card/holder', JSON.stringify({ who: 'old', what: 'x', came: 1, since: 2, process: old.program.pid, guess: 45 }).padEnd(1500));
    const ours = line.job('new', 'pass');
    await until(() => ours.said().err.includes('the turn of old is over, but not all that it started has ended'), 'ours waits');
    old.program.kill('SIGKILL');
    expect((await ours.ended).code).toBe(0);
  }, LONG);
});
