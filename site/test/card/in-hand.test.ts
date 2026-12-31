/** What once stopped the line: a file in somebody's hand, a page that nobody can read, a number used again, Ctrl-C in the wrong moment. */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { waiting } from '../../../card/line.ts';
import { until } from './line.ts';
import { begin, comes, hold, HOLDER, lives, LOG, LONG, PY, says, WARM, WINDOWS } from './trouble.ts';

describe.runIf(WINDOWS)('somebody has a file in hand', () => {
  it('log.txt, holder, or holder where others may read it, while a warm program lets go: the next one has its turn, though that one lives', async () => {
    await Promise.all(([[LOG, 0], [HOLDER, 0], [HOLDER, 1]] as const).map(async ([path, share]) => {
      const line = begin();
      line.write(path, '');
      const warm = line.python(WARM);
      await says(line, 'warm');
      await hold(line, path, share);
      await comes(line);
      lives(warm);
    }));
  }, LONG);

  it('holder, from before the turn until the job has begun: the job runs to its end, and the page names it', async () => {
    const line = begin();
    line.write(HOLDER, '{}');
    await hold(line, HOLDER, 1);
    const job = line.job('job', 'import os,time\nopen("began","w").write("yes")\nwhile not os.path.exists("go"): time.sleep(.01)\nprint("to its end")');
    await says(line, 'began');
    line.write('free', '');
    await until(() => line.page.programs?.length === 3, 'the page names it');
    expect(line.page.programs!.every((one) => one.began)).toBe(true); // or its number, given to somebody else, would keep the line shut
    line.write('go', '');
    expect(await job.ended).toMatchObject({ code: 0, out: 'to its end\n' });
  }, LONG);

  it('a ticket, whose program has let go of it: nobody waits for that one', async () => {
    const line = begin();
    line.python(`${PY}t=_Ticket(line().tickets,"quick",dict(who="a",what="x",came=1.))\nSAY("lies",t.key); WAIT("held"); t.close(); SAY("closed"); WAIT("go")`);
    await hold(line, join('cache/greenlight/queue/card/tickets', await says(line, 'lies')), 7);
    await says(line, 'closed');
    expect(waiting(line.place)).toEqual([]);
    line.python(`${PY}SAY("seen",Turn(line(),{},"quick",print,None,None).waiting())`);
    expect(await says(line, 'seen')).toBe('[]');
  }, LONG);

  it('the task of a job that waits: it begins all the same', async () => {
    const line = begin(), holds = line.python(`${PY}with line().turn("first","x"): SAY("first"); WAIT("held")`);
    await says(line, 'first');
    const job = line.job('job', 'print("began")');
    await until(() => line.waiting.length, 'it waits');
    const jobs = 'cache/greenlight/queue/card/jobs';
    await hold(line, join(jobs, readdirSync(join(line.top, jobs))[0], 'job.json'), 3);
    await holds.ended;
    expect(await job.ended).toMatchObject({ code: 0, out: 'began\n' });
  }, LONG);
});

it('Ctrl-C while it has the address already: a program that goes on does not keep it', async () => {
  const line = begin(), old = line.python(`${PY}SAY("old",os.getpid()); WAIT("go")`);
  line.write(HOLDER, JSON.stringify({ who: 'old', what: 'x', came: 1, since: 2, process: Number(await says(line, 'old')) }));
  const one = line.python(`${PY}
try: line().turn("one","x",say=lambda w: threading.Timer(.2,_thread.interrupt_main).start()).begin()
except KeyboardInterrupt: SAY("stopped")
WAIT("go")`);
  await says(line, 'stopped');
  old.program.kill('SIGKILL');
  await comes(line);
  lives(one);
}, LONG);

it('a page whose numbers were given to others, or that nobody can read: the next one begins', async () => {
  const line = begin();
  const pages = [JSON.stringify({ who: 'a', what: 'x', came: 1, since: 2, process: process.pid, programs: [{ process: process.pid, began: '1' }] }), '\0'.repeat(400), '{"who":"a","wha', 'null', '[]', '{"programs":"abc"}', '{"since":2,"programs":[null]}', '{"since":"then"}'];
  for (const [i, page] of pages.entries()) {
    line.write(HOLDER, page);
    const ours = i < 3 ? line.job('job', 'pass') : line.python(`${PY}with line().turn("ours","x"): pass`);
    const { code, err } = await ours.ended;
    expect([page, code, err.includes('nobody can read')]).toEqual([page, 0, i > 0 && i < pages.length - 1]);
    expect(line.page).toEqual({});
  }
  line.write(HOLDER, pages[0]);
  await comes(line);
}, LONG);
