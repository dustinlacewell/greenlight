/** The line with real programs, in temporary folders, without any card. */
import { afterEach, describe, expect, it } from 'vitest';
import { answers } from '../../../card/system.ts';
import { PYTHON } from './both.ts';
import { pause, TestLine, until } from './line.ts';

let line: TestLine;
const begin = (queue: object = {}): TestLine => (line = new TestLine(queue));
afterEach(() => line.end(), 60_000);

/** Writes down when it began and ended. */
const WORKS = (seconds: number) => `import time,sys\nb=time.time()\ntime.sleep(${seconds})\nopen('times.txt','a').write(f'{b} {time.time()}\\n')`;
/** Works until the file `go` lies there. */
const WAITS = 'import os,time\nopen("works","w").close()\nwhile not os.path.exists("go"): time.sleep(.02)\nopen("times.txt","a").write(f"0 {time.time()}\\n")\nprint("over")';
const times = (): [number, number][] => line.read('times.txt').trim().split('\n').filter(Boolean).map((row) => row.split(' ').map(Number) as [number, number]).sort((a, b) => a[0] - b[0]);
const overlaps = (all: [number, number][]) => all.some(([from], i) => i > 0 && from < all[i - 1][1]);

describe('one after the other', () => {
  it('its words, its exit code, its folder and its arguments are those of the job', async () => {
    begin();
    const ended = await line.job('light', 'import sys,os\nprint("to out \u00e9",os.getcwd()==os.environ["GREENLIGHT_PRODUCTION"],flush=True)\nprint("to err",file=sys.stderr)\nsys.exit(7)', {}, { PYTHONIOENCODING: 'utf-8' }).ended;
    expect(ended).toEqual({ code: 7, out: 'to out \u00e9 True\n', err: 'to err\n' });
    expect(line.rows).toMatchObject([{ who: 'light', what: 'a still', end: 'failed' }]);
    expect(await line.card({ does: 'run', who: 'a', what: 'b', command: ['no-such-program'] }).ended).toMatchObject({ code: 1, err: 'There is no program no-such-program.\n' });
  }, 60_000);

  it('twenty at once never overlap', async () => {
    begin();
    const ended = await Promise.all(Array.from({ length: 20 }, (_, i) => line.job(`maker-${i}`, WORKS(0.1)).ended));
    expect(ended.map((e) => e.code)).toEqual(Array(20).fill(0));
    expect(times()).toHaveLength(20);
    expect(overlaps(times())).toBe(false);
    expect(line.rows).toHaveLength(20);
  }, 180_000);

  it('the command is stopped: the job goes on, and the line stays shut until it has ended', async () => {
    begin();
    const first = line.job('first', WAITS);
    await until(() => line.read('works') !== undefined && line.turn.programs?.length === 2, 'the job is named');
    first.program.kill('SIGKILL');
    await first.ended;
    const second = line.job('second', WORKS(0));
    await until(() => second.said().err.includes('waiting for first'), 'the second waits');
    await pause(1500);
    expect(times()).toEqual([]);
    line.write('go', '');
    expect((await second.ended).code).toBe(0);
    expect(overlaps(times())).toBe(false);
    expect(line.rows.map((r) => [r.who, r.end])).toEqual([['first', 'done'], ['second', 'done']]);
  }, 60_000);

  it('the broker is ended: the job goes on, a new one lets nobody in before it is over, and the command still gets its code', async () => {
    begin();
    const first = line.job('first', WAITS), { broker } = await until(async () => { const s = await line.status(); return line.turn.programs?.length === 2 ? s : null; }, 'the job works');
    process.kill(broker, 'SIGKILL');
    const second = line.job('second', WORKS(0));
    await until(() => second.said().err.includes('waiting for first'), 'the second waits');
    expect((await line.status()).broker).not.toBe(broker);
    await pause(4500); // longer than the grace
    expect(times()).toEqual([]);
    line.write('go', '');
    expect(await first.ended).toEqual({ code: 0, out: 'over\n', err: '' });
    expect((await second.ended).code).toBe(0);
    expect(overlaps(times())).toBe(false);
  }, 60_000);

  it('the job is ended from outside: the next one comes within seconds', async () => {
    begin();
    const first = line.job('first', WAITS);
    const [keeper, job] = (await until(() => (line.turn.programs?.length === 2 ? line.turn.programs : null), 'the job is named')).map((p: any) => p.process);
    const second = line.job('second', WORKS(0));
    await until(() => second.said().err.includes('waiting for first'), 'the second waits');
    process.kill(keeper, 'SIGKILL');
    if (process.platform !== 'win32') process.kill(job, 'SIGKILL');
    const at = Date.now();
    expect((await second.ended).code).toBe(0);
    expect(Date.now() - at).toBeLessThan(6000);
    expect(answers(job)).toBe(false);
    expect((await first.ended)).toMatchObject({ code: 1, err: 'The job has ended without a word: its program was ended from outside.\n' });
    expect(line.rows.map((r) => [r.who, r.end])).toEqual([['first', 'died'], ['second', 'done']]);
  }, 60_000);

  it('a job inside a turn does not wait for itself', async () => {
    begin();
    const inner = JSON.stringify([process.execPath, new URL('card.ts', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), JSON.stringify({ does: 'run', who: 'inner', what: 'x', command: [PYTHON, '-c', 'print("inside")'] })]);
    const ended = await line.job('outer', `import subprocess,sys\nsys.exit(subprocess.run(${inner}).returncode)`).ended;
    expect(ended).toEqual({ code: 0, out: 'inside\n', err: '' });
    expect(line.rows.map((r) => r.who)).toEqual(['outer']);
  }, 60_000);
});

describe('what a job leaves running', () => {
  /** A job that starts one who starts the one that goes on, and ends well. With `hold` the job itself goes on until `end` lies there. */
  const LEAVES = (hold = false) => `import subprocess,sys,os,time
low=${JSON.stringify(`import subprocess,sys\nsubprocess.Popen([sys.executable,"-c",${JSON.stringify(`import os\nopen("left","w").write(str(os.getpid()))\n${WAITS}`)}],stdin=-3,stdout=-3,stderr=-3)`)}
subprocess.run([sys.executable,"-c",low])
${hold ? 'while not os.path.exists("end"): time.sleep(.02)' : ''}
print("done")`;

  it('the job ends with 0: its command goes, and the line stays shut until all of it has ended', async () => {
    begin();
    const first = line.job('first', LEAVES()), second = await until(() => line.read('left'), 'it has begun').then(() => line.job('second', WORKS(0)));
    expect(await first.ended).toEqual({ code: 0, out: 'done\n', err: expect.stringMatching(/^The job has ended, but not all that it started \(process [\d, ]+\); the line stays shut until then\.\n$/) });
    await until(() => second.said().err.includes('waiting for first'), 'the second waits');
    const { broker } = await line.status();
    process.kill(broker, 'SIGKILL');
    await pause(4500);
    expect((await line.status()).broker).not.toBe(broker);
    expect(answers(Number(line.read('left')))).toBe(true);
    expect(times()).toEqual([]);
    line.write('go', '');
    expect((await second.ended).code).toBe(0);
    expect(overlaps(times())).toBe(false);
    expect(line.rows.map((r) => [r.who, r.end])).toEqual([['first', 'done'], ['second', 'done']]);
  }, 60_000);

  it('the keeper is ended with its job: what they leave ends with them, or keeps the line shut', async () => {
    begin();
    const first = line.job('first', LEAVES(true));
    const left = Number(await until(() => line.read('left'), 'it has begun')), second = line.job('second', WORKS(0));
    await until(() => second.said().err.includes('waiting for first'), 'the second waits');
    for (const { process: number } of line.turn.programs) if (answers(number)) try { process.kill(number, 'SIGKILL'); } catch { /* it went with its keeper */ }
    if (process.platform === 'win32') await until(() => !answers(left), 'it ends with them', 2000);
    else {
      await pause(3000);
      expect(answers(left)).toBe(true);
      expect(times()).toEqual([]);
      line.write('go', '');
    }
    expect((await second.ended).code).toBe(0);
    expect(overlaps(times())).toBe(false);
    expect((await first.ended).code).toBe(1);
  }, 60_000);

  it('a broker that begins inside a job is not part of it', async () => {
    begin();
    const card = JSON.stringify([process.execPath, new URL('card.ts', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), JSON.stringify({ does: 'status' })]);
    const first = line.job('first', `import subprocess,os,time\nopen("works","w").close()\nwhile not os.path.exists("go"): time.sleep(.02)\nsubprocess.run(${card})`);
    await until(() => line.turn.programs?.length === 2, 'the job is named');
    const { broker } = await line.status();
    process.kill(broker, 'SIGKILL');
    line.write('go', '');
    expect(await first.ended).toMatchObject({ code: 0, err: '' });
    expect(line.rows).toMatchObject([{ who: 'first', end: 'done' }]);
  }, 60_000);
});

it('says who works and who waits', async () => {
  begin();
  const first = line.job('first', WAITS);
  await until(() => line.turn.programs?.length === 2, 'the first works');
  const second = line.job('second', WORKS(0), { behind: true, quick: '5' });
  await until(() => second.said().err.includes('waiting for first'), 'the second waits');
  const { out } = await line.card({ does: 'status' }).ended;
  expect(out).toMatch(/^at work: first, a still, for \d+ s\nwaits: second, a still, for \d+ s; its turn takes about 5 s; gives way to all\nthe last hour: \d+ per cent of it somebody held the line\n$/);
  line.write('go', '');
  await Promise.all([first.ended, second.ended]);
  expect((await line.card({ does: 'log' }).ended).out).toMatch(/^\d\d \w{3} \d\d:\d\d  first, a still: waited \d+ s, held \d+ s, done\n.*second, a still: .* done\n$/);
  expect((await line.card({ does: 'status' }).ended).out).toMatch(/^at work: nobody\n/);
}, 60_000);

it('waits for a program outside the line, and never takes its lock away', async () => {
  begin({ old_lock: 'cache/card.lock' });
  line.write('cache/card.lock', 'somebody');
  const job = line.job('light', 'import os\nprint(os.path.exists("cache/card.lock"))');
  await until(() => job.said().err.includes('waiting: a program outside this line has made'), 'it waits');
  await pause(1200);
  expect(line.read('cache/card.lock')).toBe('somebody');
  const { rmSync } = await import('node:fs');
  rmSync(`${line.top}/cache/card.lock`);
  expect(await job.ended).toMatchObject({ code: 0, out: 'True\n' });
  expect(line.read('cache/card.lock')).toBe('');
}, 60_000);

it('stays shut while the page of the turn can not be read, and says so', async () => {
  begin();
  const page = line.write(`${line.place.folder.slice(line.top.length + 1)}/turn.json`, '{"half');
  const job = line.job('light', 'print("drew")');
  await until(() => job.said().err.includes('can not be read'), 'it says so');
  await pause(1000);
  expect(job.said().out).toBe('');
  const { rmSync } = await import('node:fs');
  rmSync(page);
  expect(await job.ended).toMatchObject({ code: 0, out: 'drew\n' });
}, 60_000);
