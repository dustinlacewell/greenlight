/** The line with real jobs, in temporary folders, without any card. When two are at work at once, their beats mingle, and `spans` tells one of them twice. */
import { spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import { answers } from '../../../card/system.ts';
import { PYTHON } from './both.ts';
import { BEATS, pause, spans, TestLine, until } from './line.ts';

const LONG = 90_000;
let line: TestLine;
const begin = (queue: object = {}): TestLine => (line = new TestLine(queue));
afterEach(() => line.end(), LONG);

/** At work until `go` lies there. */
const WAITS = `${BEATS}works("first")\nprint("over")`, SHORT = (name = 'second') => `${BEATS}works("${name}","",.05)`;
const isAtWork = (name: string) => until(() => line.read('beats.txt').includes(name), `${name} is at work`);
/** A job that starts one who starts the one that goes on. */
const LEAVES = (then: string) => `${BEATS}low=${JSON.stringify(`import subprocess,sys\nsubprocess.Popen([sys.executable,"-c",${JSON.stringify(`${BEATS}open("left","w").write(str(os.getpid()))\nworks("first")`)}],stdin=-3,stdout=-3,stderr=-3)`)}
subprocess.run([sys.executable,"-c",low])
while not os.path.exists("left"): time.sleep(.01)
${then}`;

describe('one after the other', () => {
  it('its words, its exit code, its folder and its arguments are those of the job', async () => {
    begin();
    const ended = await line.job('light', 'import sys,os\nprint("to out \u00e9",os.getcwd()==os.environ["GREENLIGHT_PRODUCTION"],flush=True)\nprint("to err",file=sys.stderr)\nsys.exit(7)', {}, { PYTHONIOENCODING: 'utf-8' }).ended;
    expect(ended).toEqual({ code: 7, out: 'to out \u00e9 True\n', err: 'to err\n' });
    expect(line.rows).toMatchObject([{ who: 'light', what: 'a still', end: 'failed' }]);
    expect(await line.card({ does: 'run', who: 'a', what: 'b', command: ['no-such-program'] }).ended).toMatchObject({ code: 1, err: 'There is no program no-such-program.\n' });
  }, LONG);

  it('quick before ordinary before behind, and never two', async () => {
    begin();
    const first = line.job('first', WAITS);
    await isAtWork('first');
    const all = [];
    for (const [who, more] of [['behind', { behind: true }], ['one', {}], ['two', { quick: '31' }], ['quick', { quick: '5' }]] as const) {
      all.push(line.job(who, SHORT(who), more));
      await until(() => line.waiting.includes(who), `${who} waits`);
    }
    expect(line.waiting).toEqual(['quick', 'one', 'two', 'behind']);
    line.write('go', '');
    expect((await Promise.all([first, ...all].map((job) => job.ended))).map((e) => e.code)).toEqual([0, 0, 0, 0, 0]);
    expect(spans(line)).toEqual(['first', 'quick', 'one', 'two', 'behind']);
    expect(line.rows.map((r) => r.who)).toEqual(['first', 'quick', 'one', 'two', 'behind']);
  }, LONG);

  it('a job inside a turn does not wait for itself', async () => {
    begin();
    const inner = JSON.stringify([process.execPath, new URL('card.ts', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), JSON.stringify({ does: 'run', who: 'inner', what: 'x', command: [PYTHON, '-c', 'print("inside")'] })]);
    expect(await line.job('outer', `import subprocess,sys\nsys.exit(subprocess.run(${inner}).returncode)`).ended).toEqual({ code: 0, out: 'inside\n', err: '' });
    expect(line.rows.map((r) => r.who)).toEqual(['outer']);
  }, LONG);
});

describe('somebody is ended', () => {
  it.each(['the command', 'the command and all its children'])('%s: the job goes on, and the line stays shut until it has ended', async (who) => {
    begin();
    const first = line.job('first', WAITS);
    await isAtWork('first');
    if (who === 'the command' || process.platform !== 'win32') first.program.kill('SIGKILL');
    else spawnSync('taskkill', ['/T', '/F', '/PID', String(first.program.pid)], { windowsHide: true });
    await first.ended;
    const second = line.job('second', SHORT());
    await until(() => second.said().err.includes('waiting for first: a still'), 'the second waits');
    await pause(1000);
    line.write('go', '');
    expect((await second.ended).code).toBe(0);
    expect(spans(line)).toEqual(['first', 'second']);
    expect(line.rows.map((r) => [r.who, r.end])).toEqual([['first', 'done'], ['second', 'done']]);
  }, LONG);

  it('the command of one who still waits: its job comes to its turn all the same', async () => {
    begin();
    const first = line.job('first', WAITS);
    await isAtWork('first');
    const second = line.job('second', SHORT());
    await until(() => second.said().err.includes('waiting for first'), 'the second waits');
    second.program.kill('SIGKILL');
    line.write('go', '');
    await isAtWork('second');
    await until(() => line.rows.length === 2, 'both have ended');
  }, LONG);

  it('by Ctrl-C: who waits is out of the line, who works goes on', async () => {
    begin();
    const first = line.job('first', WAITS);
    await isAtWork('first');
    const second = line.job('second', SHORT());
    await until(() => second.said().err.includes('waiting for first'), 'the second waits');
    for (const who of ['first', 'second']) line.write(`ctrl-c-${who}`, '');
    expect((await second.ended).code).toBe(130);
    await until(() => !line.waiting.length, 'nobody waits');
    await until(() => first.said().err.includes('The job goes on until it ends by itself'), 'it says so');
    line.write('go', '');
    expect(await first.ended).toMatchObject({ code: 0, out: 'over\n' });
    expect(line.rows.map((r) => r.who)).toEqual(['first']);
  }, LONG);

  it('the keeper: the next one begins when nothing of the job is left, and at once', async () => {
    begin();
    const first = line.job('first', LEAVES('works("first","end")')), left = Number(await until(() => line.read('left'), 'all of it runs'));
    const second = line.job('second', SHORT());
    await until(() => second.said().err.includes('waiting for first'), 'the second waits');
    const { programs = [], process: job } = line.page;
    process.kill(programs[0].process, 'SIGKILL');
    if (process.platform !== 'win32') { // there the job outlives its keeper, and the line stays shut for it
      await pause(1500);
      expect([answers(job!), answers(left), spans(line)]).toEqual([true, true, ['first']]);
      for (const one of [job!, left]) process.kill(one, 'SIGKILL');
    }
    expect((await second.ended).code).toBe(0);
    expect([answers(job!), answers(left)]).toEqual([false, false]);
    expect(spans(line)).toEqual(['first', 'second']);
    expect(await first.ended).toMatchObject({ code: 1, err: 'The job has ended without a word: its program was ended from outside.\n' });
    expect(line.rows.map((r) => [r.who, r.end])).toEqual([['first', 'died'], ['second', 'done']]);
  }, LONG);

  it('the keeper of one who waits: it is gone from the line', async () => {
    begin();
    const first = line.job('first', WAITS);
    await isAtWork('first');
    const second = line.job('second', SHORT()), third = line.job('third', SHORT('third'), { behind: true });
    const { process: keeper } = await until(async () => (await import('../../../card/line.ts')).waiting(line.place).find((t) => t.who === 'second'), 'the second waits');
    process.kill(keeper, 'SIGKILL');
    await until(() => !line.waiting.includes('second'), 'nobody sees it any more');
    line.write('go', '');
    expect([(await second.ended).code, (await third.ended).code]).toEqual([1, 0]);
    expect(spans(line)).toEqual(['first', 'third']);
  }, LONG);
});

it('the job leaves a program running and ends with 0: its command goes, and the line stays shut until all of it has ended', async () => {
  begin();
  const first = line.job('first', LEAVES('print("done")')), second = await isAtWork('first').then(() => line.job('second', SHORT()));
  expect(await first.ended).toEqual({ code: 0, out: 'done\n', err: expect.stringMatching(/^The job has ended, but not all that it started \(process [\d, ]+\); the line stays shut until then\.\n$/) });
  await until(() => second.said().err.includes('waiting for first'), 'the second waits');
  await pause(1000);
  expect(spans(line)).toEqual(['first']);
  line.write('go', '');
  expect((await second.ended).code).toBe(0);
  expect(spans(line)).toEqual(['first', 'second']);
  expect(line.rows.map((r) => [r.who, r.end])).toEqual([['first', 'done'], ['second', 'done']]);
}, LONG);

it('says who works and who waits', async () => {
  begin();
  const first = line.job('first', WAITS);
  await isAtWork('first');
  const second = line.job('second', SHORT(), { behind: true });
  await until(() => second.said().err.includes('waiting for first'), 'the second waits');
  expect((await line.card({ does: 'status' }).ended).out).toMatch(/^at work: first, a still, for \d+ s\nwaits: second, a still, for \d+ s; gives way to all\nthe last hour: \d+ per cent of it somebody held the line\n$/);
  line.write('go', '');
  await Promise.all([first.ended, second.ended]);
  expect((await line.card({ does: 'log' }).ended).out).toMatch(/^\d\d \w{3} \d\d:\d\d  first, a still: waited \d+ s, held \d+ s, done\n.*second, a still: .* done\n$/);
  expect((await line.card({ does: 'status' }).ended).out).toMatch(/^at work: nobody\n/);
}, LONG);
