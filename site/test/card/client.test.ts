/** The client for renderers in Python (card/client/greenlight_card.py), with real programs that only pretend to draw. */
import { afterEach, describe, expect, it } from 'vitest';
import { cardLine } from '../../server/read/card-line.ts';
import { BEATS, pause, spans, TestLine, until } from './line.ts';

const LONG = 90_000;
let line: TestLine;
const begin = (queue: object = {}): TestLine => (line = new TestLine(queue));
afterEach(() => line.end(), LONG);
const beats = (name: string): number => line.beats().split('\n').filter((row) => row.startsWith(`${name} `)).length;
const isAtWork = (name: string) => until(() => beats(name), `${name} is at work`);
const waits = (who: string) => until(() => line.waiting.includes(who), `${who} waits`);
const TURN = (name: string, does: string, more = '') => `${BEATS}from greenlight_card import line\nwith line().turn("${name}","x"${more}) as t: ${does}`;
const HAND = `${BEATS}from greenlight_card import hand\nHAND=hand(lambda: print("settled",flush=True))\n`;

describe('a program that takes its own turns', () => {
  it('lets others in between two pictures, and comes back; a job of the command waits for it, and it for the job', async () => {
    begin();
    const long = line.python(TURN('long', '\n while not os.path.exists("go"): beat("long"); time.sleep(.01); t.step_aside(1)'));
    await isAtWork('long');
    const job = line.job('job', `${BEATS}works("job","",1)`);
    expect((await job.ended).code).toBe(0);
    const before = beats('long');
    await until(() => beats('long') > before, 'the long one goes on');
    line.write('go', '');
    expect(await long.ended).toMatchObject({ code: 0 });
    expect(spans(line)).toEqual(['long', 'job', 'long']);
    expect(line.rows.map((r) => [r.who, r.end])).toEqual([['long', 'done'], ['job', 'done'], ['long', 'done']]);
  }, LONG);

  it('lets a quick one in at once, and one behind not at all', async () => {
    begin();
    const long = line.python(TURN('long', '\n while not os.path.exists("go"): beat("long"); time.sleep(.01); t.step_aside()'));
    await isAtWork('long');
    const behind = line.python(TURN('behind', 'works("behind","")', ',behind=True'));
    await waits('behind');
    expect((await line.python(TURN('quick', 'works("quick","",.05)', ',said=5')).ended).code).toBe(0);
    await until(() => spans(line).length === 3, 'the long one goes on');
    line.write('go', '');
    await Promise.all([long.ended, behind.ended]);
    expect(spans(line)).toEqual(['long', 'quick', 'long', 'behind']);
  }, LONG);

  it('is ended in its turn: the next one comes at once, and the site sees each', async () => {
    begin();
    const one = line.python(TURN('one', 'works("one")'));
    await isAtWork('one');
    const two = line.python(TURN('two', 'works("two")', ',behind=True'));
    await waits('two');
    const seen = () => cardLine(line.top, Date.now()).map((t) => [t.who, t.class, !!t.since]);
    expect(seen()).toEqual([['one', 'ordinary', true], ['two', 'behind', false]]);
    one.program.kill('SIGKILL');
    await isAtWork('two');
    expect(seen()).toEqual([['two', 'behind', true]]);
    line.write('go', '');
    await two.ended;
    expect(seen()).toEqual([]);
    expect(line.rows.map((r) => [r.who, r.end])).toEqual([['one', 'died'], ['two', 'done']]);
  }, LONG);

  it('a program that works inside a turn keeps the line shut when that turn is over', async () => {
    begin();
    const inner = JSON.stringify(TURN('inner', 'works("inner")'));
    const outer = line.python(TURN('outer', `\n subprocess.Popen([sys.executable,"-c",${inner}])\n while not any(n.startswith("beats-") for n in os.listdir(".")): time.sleep(.01)`));
    await isAtWork('inner');
    const next = line.python(TURN('next', 'works("next","")'));
    await until(() => next.said().err.includes('a program still works inside the turn of'), 'the next one waits');
    await pause(1000);
    line.write('go', '');
    await Promise.all([outer.ended, next.ended]);
    expect(spans(line)).toEqual(['inner', 'next']);
  }, LONG);

  it('who gives up is forgotten', async () => {
    begin();
    const holds = line.python(TURN('one', 'works("one")'));
    await isAtWork('one');
    const { out } = await line.python('from greenlight_card import line\ntry: line().turn("two","x",patience=1).begin()\nexcept TimeoutError as e: print(e)').ended;
    expect([out, line.waiting]).toEqual(['It was not our turn within 1 seconds.\n', []]);
    line.write('go', '');
    await holds.ended;
  }, LONG);
});

describe('a warm program', () => {
  it('keeps the card while nobody waits, and is off it soon after its last launch when somebody does', async () => {
    begin();
    const warm = line.job('warm', `${HAND}with HAND: beat("warm")\nwhile not os.path.exists("go"): time.sleep(.01)\nwith HAND: beat("warm"); time.sleep(.1)\nprint(HAND.waited>=0, HAND.mine()>0)`, { ownTurns: true });
    await isAtWork('warm');
    await pause(3000);
    expect((await line.holder())?.who).toBe('warm');
    expect((await line.job('other', `${BEATS}beat("other")`).ended).code).toBe(0);
    line.write('go', '');
    expect(await warm.ended).toEqual({ code: 0, out: 'settled\nTrue True\nsettled\n', err: '' });
    expect(spans(line)).toEqual(['warm', 'other', 'warm']);
    expect(line.rows[0].held).toBeLessThan(2); // it counts only until the last launch
  }, LONG);

  it('finds no room: it lets go of the card and waits', async () => {
    begin();
    const warm = line.job('warm', `${HAND}HAND.free=lambda: int(open("free").read())\nwith HAND: beat("warm")\nHAND.room(100)\nwith HAND: beat("warm")`, { ownTurns: true });
    line.write('free', '50');
    await isAtWork('warm');
    await until(async () => !(await line.holder()), 'it is off the card');
    expect((await line.job('other', `${BEATS}beat("other")`).ended).code).toBe(0);
    line.write('free', '100');
    expect((await warm.ended).code).toBe(0);
    expect(spans(line)).toEqual(['warm', 'other', 'warm']);
  }, LONG);

  it('an error of the driver stops the warm start for all', async () => {
    begin();
    expect((await line.job('warm', `${HAND}HAND.trouble("launch: 700")\nHAND.trouble("its echo")`, { ownTurns: true }).ended).code).toBe(0);
    const { err } = await line.job('warm', 'import os\nassert "GREENLIGHT_HOLDS" in os.environ', { ownTurns: true }).ended;
    expect(err).toMatch(/^An ordinary turn: the warm start is stopped for all since an error of the driver: launch: 700\. Look, tell the director, then delete .*\n$/);
  }, LONG);

  it('so many are loaded at once, and the last seat is for quick ones; an ended one leaves its seat', async () => {
    begin({ seats: 2 });
    const SITS = 'import time,os\nopen("sits-"+os.environ["GREENLIGHT_WHO"],"w").write("yes")\nwhile not os.path.exists("go"): time.sleep(.01)';
    const sit = (who: string, more = {}) => line.job(who, SITS, { ownTurns: true, ...more }), sits = (who: string) => until(() => line.read(`sits-${who}`), `${who} sits`);
    const one = line.python('import os,time\nfrom greenlight_card import line\nwith line().seat("one"): open("sits-one","w").write("yes"); time.sleep(600)');
    await sits('one');
    const two = sit('two');
    await until(() => two.said().err.includes('waiting for one of 2 seats'), 'the second waits');
    const quick = sit('quick', { quick: '5' });
    await sits('quick');
    expect(line.read('sits-two')).toBe('');
    one.program.kill('SIGKILL');
    await sits('two');
    line.write('go', '');
    expect((await Promise.all([two.ended, quick.ended])).map((e) => e.code)).toEqual([0, 0]);
  }, LONG);
});

it('the share of the person at the screen: whenever they may be there, or nobody can tell', async () => {
  begin({ share: 25 });
  const { out, err } = await line.python(`
import json
from greenlight_card import Share, line
said=dict(untouched=5000., loudness=0., heat=40)
def sense(name):
    def ask():
        if said[name] is None: raise OSError
        return said[name]
    return ask
card=line()
def part(now, share=None, **more):
    said.update(untouched=5000., loudness=0., heat=40); said.update(more)
    s=share or Share(card, tuple(map(sense, said)))
    return s.somebody(now), s
print(*[part(0., **m)[0] for m in [{}, dict(untouched=599.), dict(untouched=None), dict(loudness=.1), dict(loudness=None), dict(heat=80)]])
_, s = part(0., loudness=.1, heat=80)
print(*[part(t, s)[0] for t in [59., 119., 121.]])
said.update(untouched=1.); s.looked=-9e9; print(s.free())
settled=[]; s.rest(lambda: settled.append(1)); print(len(settled))
said.update(untouched=5000.); s.looked=s.heard=s.hot_until=-9e9
for _ in range(8): s.rest(lambda: settled.append(1))
print(s.free(), len(settled))
open("greenlight.json","w").write(json.dumps(dict(queue=dict(share=0)))); said.update(untouched=1.); s.looked=-9e9; print(s.free())`).ended;
  expect({ out, err }).toEqual({ out: 'False True True True True True\nTrue True False\n25\n1\n0 3\n0\n', err: '' });
}, LONG);
