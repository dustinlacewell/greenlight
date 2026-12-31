/** What once kept all out: a program that sleeps, that does not answer or that stands ready inside a turn that is over, and a clock set back. */
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, it } from 'vitest';
import { begin, comes, lives, LONG, PY, says, WARM, WINDOWS } from './trouble.ts';

const SEAT = (name: string, more = '') => `${PY}\nwith line().seat("${name}"${more}): SAY("${name}"); WAIT("go")`;
const STANDS = (came: string) => `${PY}t=_Ticket(line().folder/"seats","ordinary",dict(who="stands",what="x",came=${came}))\nSAY("stands"); WAIT("go")`;
it('the seat for quick turns is free: they have it, whoever has waited long before them', async () => {
  for (const isPython of [true, false]) {
    const line = begin({ seats: 2 });
    line.python(SEAT('sits'));
    await says(line, 'sits');
    line.python(STANDS('time.time()-700'));
    await says(line, 'stands');
    if (isPython) line.python(SEAT('quick', ',said=5')); else line.job('node', 'open("quick","w").write("yes")', { ownTurns: true, quick: '5' });
    await says(line, 'quick');
  }
}, LONG);

it('who stands first sleeps, and is stepped over: at the seats, and at the card, though the clock is set back', async () => {
  const [seats, line] = [begin({ seats: 3 }), begin()], card = (name: string) => JSON.stringify(pathToFileURL(resolve(import.meta.dirname, '../../../card', name)).href);
  seats.python(STANDS('time.time()'));
  line.python(`${PY}t=_Ticket(line().tickets,"quick",dict(who="sleeps",what="x",came=time.time()))\nSAY("stands"); WAIT("go")`);
  await Promise.all([seats, line].map((one) => says(one, 'stands')));
  seats.python(SEAT('python'));
  seats.job('node', 'import os,time\nopen("node","w").write("yes")\nwhile not os.path.exists("go"): time.sleep(.01)', { ownTurns: true });
  line.start(process.execPath, ['--input-type=module', '-e', `
import { takeTurn, now } from ${card('line.ts')}; import { writeFileSync } from 'node:fs';
const real = Date.now; setTimeout(() => { Date.now = () => real() - 3600_000; }, 1000);
const turn = await takeTurn(${JSON.stringify(line.place)}, { who: 'node', what: 'x', class: 'quick', came: now() }, { us: [], running: async () => [] }, () => {});
writeFileSync('node', 'yes'); await turn.end('done'); process.exit();`]);
  await Promise.all([says(seats, 'python'), says(seats, 'node'), says(line, 'node')]);
}, LONG);

it('the clock is set back: a warm program lets go when it is idle, and a long one lets others in', async () => {
  const [line, other] = [begin(), begin()];
  const warm = line.python(WARM.replace('SAY("warm")', 'SAY("warm"); real=time.time; time.time=lambda: real()-3600'));
  const long = other.python(`${PY}\nwith line().turn("long","x") as t:\n SAY("long"); real=time.time; time.time=lambda: real()-300\n while not os.path.exists("go"): time.sleep(.01); t.step_aside(1)`);
  await Promise.all([says(line, 'warm').then(() => comes(line)), says(other, 'long').then(() => comes(other))]);
  lives(warm);
  lives(long);
}, LONG);

it('a holder that answers nobody: `card status` says so', async () => {
  const line = begin();
  line.python(`${PY}from greenlight_card import _Address,_do\na=_Address(); _do(a.take(line().address)); SAY("there"); WAIT("go")`);
  await says(line, 'there');
  expect((await line.card({ does: 'status' }).ended).out).toMatch(/^at work: somebody who does not answer; .*holder says who\n/);
}, LONG);

it('a warm program inside a turn that has ended keeps the line shut only while it works', async () => {
  const line = begin();
  const outer = line.python(`${PY}with line().turn("outer","x"): subprocess.Popen([sys.executable,"-c",${JSON.stringify(WARM)}]); WAIT("warm")`);
  await says(line, 'warm');
  await comes(line);
  line.write('go', '');
  await outer.ended;
}, LONG);

it.skipIf(WINDOWS || process.platform === 'darwin')('a fork of the holder does not keep the address', async () => {
  const line = begin();
  line.python(`${PY}
with line().turn("one","x"):
    if not os.fork():
        with line().turn("inside","x"): SAY("fork")
        WAIT("go"); os._exit(0)
    WAIT("fork")
SAY("over"); WAIT("go")`);
  await says(line, 'over');
  await comes(line);
}, LONG);
