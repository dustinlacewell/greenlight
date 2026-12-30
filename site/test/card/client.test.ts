/** The client for renderers in Python (card/client/greenlight_card.py), with real programs that only pretend to draw. */
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Presence } from '../../../card/presence.ts';
import { PYTHON } from './both.ts';
import { pause, TestLine, until } from './line.ts';

let line: TestLine;
const begin = (queue: object = {}): TestLine => (line = new TestLine(queue));
afterEach(() => line?.end(), 60_000);

const CLIENT = { PYTHONPATH: resolve(import.meta.dirname, '../../../card/client') };
/** `launch(name, seconds)` writes down when it began and ended. */
const LAUNCH = 'import time,os\ndef launch(name,s):\n b=time.time(); time.sleep(s); open("times.txt","a").write(f"{name} {b} {time.time()}\\n")\n';
const launches = (): { name: string; from: number; to: number }[] => line.read('times.txt').trim().split('\n').filter(Boolean)
  .map((row) => row.split(' ')).map(([name, from, to]) => ({ name, from: Number(from), to: Number(to) })).sort((a, b) => a.from - b.from);
const overlaps = (): boolean => launches().some(({ from }, i, all) => i > 0 && from < all[i - 1].to);
const python = (text: string) => line.start(PYTHON, ['-c', LAUNCH + text], CLIENT);
/** Draws until `go` lies there. `idle`: seconds between the launches. */
const DRAWS = (name: string, idle = 0.02) => `from greenlight_card import hand\nHAND=hand(lambda: None)\nwhile not os.path.exists("go"):\n with HAND: launch("${name}",.05)\n time.sleep(${idle})\nprint("over",flush=True)\n`;

describe('a program that takes its own turns', () => {
  it('gives way between two launches, and comes back', async () => {
    begin();
    const works = (name: string, after: number) => `from greenlight_card import line\nwith line().turn("${name}","x",behind=${name === 'long' ? 'True' : 'False'}) as t:\n for i in range(${name === 'long' ? 30 : 2}):\n  launch("${name}",.1); t.step_aside(${after})\n`;
    const long = python(works('long', 1));
    await until(() => launches().length > 0, 'the first launch');
    const short = python(works('short', 120));
    expect([(await short.ended).code, (await long.ended).code]).toEqual([0, 0]);
    expect(overlaps()).toBe(false);
    const names = launches().map((l) => l.name);
    expect(names.slice(names.indexOf('short'), names.indexOf('short') + 2)).toEqual(['short', 'short']);
    expect(names.at(-1)).toBe('long');
    expect(line.rows.map((r) => [r.who, r.end])).toEqual([['long', 'done'], ['short', 'done'], ['long', 'done']]);
  }, 120_000);

  it('a warm one takes the card at its first launch, and is off it soon after its last when somebody waits', async () => {
    begin();
    const warm = line.job('warm', `${LAUNCH}from greenlight_card import hand\nHAND=hand(lambda: print("settled",flush=True))\nwith HAND: launch("warm",.1)\nwhile not os.path.exists("go"): time.sleep(.05)\nwith HAND: launch("warm",.1)\nprint(HAND.waited>=0, HAND.mine()>0)\n`, { ownTurns: true });
    await until(() => launches().length === 1, 'the first launch');
    await pause(3000);
    expect((await line.status()).turn.who).toBe('warm'); // nobody waits, so it stays
    expect((await line.job('other', `${LAUNCH}launch("other",.1)`).ended).code).toBe(0);
    line.write('go', '');
    expect(await warm.ended).toEqual({ code: 0, out: 'settled\nTrue True\nsettled\n', err: '' });
    expect(launches().map((l) => l.name)).toEqual(['warm', 'other', 'warm']);
  }, 60_000);

  it('its broker is ended: the launch goes on, the next waits for the word of a new one, and nobody comes between', async () => {
    begin();
    const warm = line.job('warm', LAUNCH + DRAWS('warm'), { ownTurns: true });
    await until(() => launches().length > 5, 'it draws');
    const { broker } = await line.status();
    process.kill(broker, 'SIGKILL');
    const other = line.job('other', `${LAUNCH}launch("other",.1)`);
    await until(() => other.said().err.includes('waiting for warm'), 'the other waits');
    const before = launches().length;
    await pause(4500);
    expect(launches().length).toBeGreaterThan(before + 10);
    expect(launches().some((l) => l.name === 'other')).toBe(false);
    line.write('go', '');
    expect(await warm.ended).toMatchObject({ code: 0, out: 'over\n' });
    expect((await other.ended).code).toBe(0);
    expect(overlaps()).toBe(false);
    expect(line.rows.map((r) => r.who)).toEqual(['warm', 'other']);
  }, 60_000);

  it('the command that sent it is stopped: it ends by itself between two launches', async () => {
    begin();
    const warm = line.job('warm', LAUNCH + DRAWS('warm'), { ownTurns: true });
    await until(() => launches().length > 2, 'it draws');
    warm.program.kill('SIGKILL');
    await until(async () => { const s = await line.status(); return !s.turn; }, 'the line is free');
    const last = launches().at(-1)!;
    await pause(700);
    expect(launches().at(-1)).toEqual(last);
    expect(line.rows.map((r) => [r.who, r.end])).toEqual([['warm', 'done']]);
  }, 60_000);

  it('is ended in its turn: the next one comes within seconds', async () => {
    begin();
    const one = python('from greenlight_card import line\nwith line().turn("one","x"): launch("one",60)\n');
    await until(async () => (await line.status()).turn?.who === 'one', 'it has its turn');
    const two = python('from greenlight_card import line\nwith line().turn("two","x"): launch("two",.1)\n');
    await pause(1000);
    const at = Date.now();
    one.program.kill('SIGKILL');
    expect((await two.ended).code).toBe(0);
    expect(Date.now() - at).toBeLessThan(4000);
    expect(line.rows.map((r) => [r.who, r.end])).toEqual([['one', 'died'], ['two', 'done']]);
  }, 60_000);

  it('an error of the driver stops the warm start for all', async () => {
    begin();
    expect((await line.job('warm', 'from greenlight_card import hand\nHAND=hand(lambda: None)\nHAND.trouble("launch: 700")\n', { ownTurns: true }).ended).code).toBe(0);
    const { err } = await line.job('warm', 'pass', { ownTurns: true }).ended;
    expect(err).toContain('An ordinary turn: the warm start is stopped for all since an error of the driver: launch: 700. Look, tell the director, then delete ');
  }, 60_000);

  it('who gives up in the line is forgotten there', async () => {
    begin();
    const holds = python('from greenlight_card import line\nwith line().turn("one","x"):\n while not os.path.exists("go"): time.sleep(.05)\n');
    await until(async () => (await line.status()).turn, 'it has its turn');
    const { out } = await python('from greenlight_card import line\ntry:\n line().turn("two","x",patience=1).__enter__()\nexcept TimeoutError as e: print(e)\n').ended;
    expect(out).toBe('It was not our turn within 1 seconds.\n');
    await until(async () => !(await line.status()).waiting.length, 'nobody waits');
    line.write('go', '');
    await holds.ended;
  }, 60_000);
});

describe('beside the line', () => {
  it('memory: who finds no room waits until another has given some back', async () => {
    begin({ memory: { soft: 1, hard: 1 } });
    const room = (name: string, more: string) => line.job(name, `import time,os\nfrom greenlight_card import hand\nHAND=hand(lambda: None)\nHAND.room(${600 << 20})\nopen("${name}","w").write(str(time.time()))\n${more}`, { ownTurns: true });
    const one = room('one', 'while not os.path.exists("go"): time.sleep(.05)\nopen("back","w").write(str(time.time()))\nHAND.room(-(1<<29))\ntime.sleep(3)');
    await until(() => line.read('one'), 'the first has room');
    const two = room('two', '');
    await pause(2500);
    expect(line.read('two')).toBe('');
    line.write('go', '');
    await Promise.all([one.ended, two.ended]);
    expect(Number(line.read('two'))).toBeGreaterThan(Number(line.read('back')));
  }, 60_000);

  it('seats: so many programs are loaded at once, and the last seat is for short turns', async () => {
    begin({ seats: 2 });
    const SITS = 'import time,os\nopen("sits-"+os.environ["GREENLIGHT_WHO"],"w").close()\nwhile not os.path.exists("go"): time.sleep(.05)';
    const [one, two] = [line.job('one', SITS, { ownTurns: true }), await until(() => line.json('cache/greenlight/queue/card/loaded.json').seats?.length === 1, 'the first sits').then(() => line.job('two', SITS, { ownTurns: true }))];
    await until(() => two.said().err.includes('waiting for one of 2 seats'), 'the second waits');
    const short = line.job('short', SITS, { ownTurns: true, quick: '5' });
    await until(() => line.json('cache/greenlight/queue/card/loaded.json').seats?.length === 2, 'the short one sits');
    expect(two.said().out).toBe('');
    line.write('go', '');
    expect((await Promise.all([one.ended, two.ended, short.ended])).map((e) => e.code)).toEqual([0, 0, 0]);
  }, 60_000);

  it('the share of the screen', async () => {
    begin();
    const { out } = await python('from greenlight_card import Share\ns=Share()\nn=[]\nwith s.work(): time.sleep(.05)\nfor i in range(8): s.rest(lambda: n.append(1))\nprint(s.free(), len(n))\n').ended;
    expect(out).toBe('0 2\n');
  }, 60_000);
});

it('whether somebody is there: yes until we know better, and yes whenever it can not be told', async () => {
  let said: unknown = { untouched: 5000, loudness: 0, heat: 40 }, asked = 0;
  const presence = new Presence({ ask: async () => { asked++; return said; }, end: () => {} }), now = Date.now() / 1000;
  expect(presence.free(0, now)).toBe(0);
  expect(asked).toBe(0);
  expect(presence.free(25, now)).toBe(25);
  await pause(5);
  expect(presence.free(25, now)).toBe(0);
  said = { untouched: null, loudness: 0, heat: 40 };
  presence.free(25, now + 2);
  await pause(5);
  expect(presence.free(25, now + 2)).toBe(25);
});
