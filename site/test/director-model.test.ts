/** The model and effort they choose: what the grid is made of, what is refused, and that a change comes between two turns and leaves the talk whole. */
import { existsSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOKEN_HEADER, type Standing } from '../shared/director.ts';
import { modelsWith, type Models, type Pair } from '../shared/models.ts';
import { director } from '../server/director/director.ts';
import { gridIn, inOrder, pairIn, type Told } from '../server/director/grid.ts';
import { ownFile } from '../server/base/own-file.ts';
import { DIR } from '../shared/folders.ts';
import { keptIn, talkFile, talkIn } from '../server/director/keep.ts';
import { modelList } from '../server/director/models.ts';
import { pairFile, pairs } from '../server/director/pair.ts';
import type { Heard, Order, Session } from '../server/director/runner.ts';
import { context, serve } from '../server/http/app.ts';
import { directorDoor } from '../server/http/director.ts';
import type { Door } from '../server/http/guard.ts';
import { fixture } from './fixture.ts';

const soon = <T,>(what: () => T) => vi.waitFor(what, { timeout: 3000 });
let f: ReturnType<typeof fixture>;
let ends: (() => void)[];
beforeEach(() => { f = fixture(); ends = []; });
afterEach(() => { for (const end of ends) end(); f.remove(); });

const TOLD: Told[] = [
  { value: 'default', resolvedModel: 'm-large-2', displayName: 'Default', supportedEffortLevels: ['low', 'high', 'max'] },
  { value: 'large', resolvedModel: 'm-large-2', displayName: 'Large 2', description: 'for much', supportedEffortLevels: ['low', 'high', 'max'] },
  { value: 'mid', resolvedModel: 'm-mid-1', displayName: 'Mid 1', supportedEffortLevels: ['low', 'high', 'xhigh', 'max'] },
  { value: 'old', resolvedModel: 'm-old', displayName: 'Old', overflow: true },
];
const HOLDS = new Map([['large', 900], ['mid', 300], ['old', 200]]);
const grid = gridIn(TOLD, HOLDS);
const LARGE: Pair = { model: 'large', effort: 'high' };
const MID: Pair = { model: 'mid', effort: 'xhigh' };

describe('the grid', () => {
  it('is made of what Claude Code tells, without the same row twice', () => {
    expect(grid.models.map((m) => m.id)).toEqual(['large', 'mid', 'old']);
    expect(grid.models[2]).toEqual({ id: 'old', name: 'Old', efforts: [], is: 'm-old', older: true, holds: 200 });
    expect(grid.efforts).toEqual([{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }, { id: 'xhigh', name: 'X-high' }, { id: 'max', name: 'Max' }]);
    expect(gridIn([TOLD[0]]).models.map((m) => m.id)).toEqual(['default']);
    expect(inOrder([['a', 'c'], ['a', 'b', 'c']])).toEqual(['a', 'b', 'c']);
  });
  it('says what runs, what waits and when a choice takes hold', () => {
    const at = (s: Partial<Standing>) => modelsWith(grid, { state: 'resting', ...s });
    expect(at({ size: { used: 250, model: 'm-mid-1[1m]', effort: 'low' } })).toMatchObject({ now: { model: 'mid', effort: 'low' }, takes: 'now', tooSmall: ['old'] });
    expect(at({ size: { used: 400, model: 'm-mid-1' } }).tooSmall).toEqual(['old']);
    expect(at({ state: 'working', model: { chosen: MID, waits: MID } })).toMatchObject({ waits: MID, chosen: MID, takes: 'after-turn' });
    expect(modelsWith({ ...grid, chosen: MID }, { state: 'asleep' })).toMatchObject({ waits: MID, takes: 'next-words', tooSmall: [] });
  });
  it('takes only a cell it has, and none the talk is too long for', () => {
    const now: Models = modelsWith(grid, { state: 'resting', size: { used: 412_000, model: 'm-large-2' } });
    const at = { ...now, models: now.models.map((m) => ({ ...m, holds: m.id === 'mid' ? 217_000 : 900_000 })), tooSmall: ['mid'] };
    expect([pairIn(at, LARGE), pairIn(at, { model: 'old' })]).toEqual([LARGE, { model: 'old' }]);
    expect(pairIn(at, MID, 412_000)).toEqual({ no: 'Too small for this chat (needs 412k)' });
    for (const bad of [{ model: 'large' }, { model: 'large', effort: 'xhigh' }, { model: 'old', effort: 'low' }, { model: '--x', effort: 'low' }, {}, { model: ['large'], effort: 'low' }]) expect(pairIn(at, bad)).toHaveProperty('no');
    expect(pairIn({ ...at, models: [] }, LARGE)).toHaveProperty('no');
  });
  it('is asked for once, kept on the disk, and measured anew for another window', async () => {
    let [asked, window, now, broken] = [0, undefined as number | undefined, 1e12, false];
    const make = () => modelList({ root: f.root, window: () => window, now: () => now, ask: async () => { asked++; if (broken) throw new Error('no answer'); return { told: TOLD, holds: HOLDS }; } });
    const one = make();
    expect((await Promise.all([one(), one()]))[1].models).toHaveLength(3);
    now += 1000;
    await make()();
    expect(asked).toBe(1);
    window = 150_000;
    await one();
    expect(asked).toBe(2);
    broken = true;
    now += 25 * 3600_000;
    expect((await one()).models).toHaveLength(3);
    await soon(() => expect(asked).toBe(3));
  });
});

function open(used = 100, model = '') {
  const did: string[] = [];
  const orders: Order[] = [];
  let hear!: (h: Heard) => void;
  let runs = 'large';
  let fails = false;
  const one = director({ root: f.root, talk: talkIn(f.root), kept: keptIn(f.root), model, file: talkFile(), instructions: () => '',
    runner: async (order, h) => {
      hear = h;
      orders.push(order);
      runs = order.model || 'large';
      return { send: (w) => { did.push(`words ${w}`); }, async stop() {}, async stopOne() {}, async letGo() {}, compact() {}, end() { did.push('end'); },
        async use(pair) { if (fails) throw new Error('Model not found'); runs = pair.model; did.push(`use ${pair.model} ${pair.effort}`); },
        async size() { return { used, window: HOLDS.get(runs)!, model: runs, effort: 'low' }; } };
    } });
  ends.push(one.end);
  let standing: Standing = one.listen((n) => { if (n.standing) standing = n.standing; }).standing;
  let n = 0;
  return { one, did, orders, now: () => standing, hear: (h: Heard) => hear(h), fail: () => { fails = true; },
    say: (words: string) => one.say(words, { id: `m-${String(++n).padStart(12, '0')}` }), uses: () => did.filter((d) => d.startsWith('use')) };
}
async function resting(t: ReturnType<typeof open>) {
  t.say('Go');
  await soon(() => expect(t.did.some((d) => d.startsWith('words'))).toBe(true));
  t.hear({ is: 'session', id: 's-1' });
  t.hear({ is: 'says', words: 'Good morning.' });
  t.hear({ is: 'rests' });
}

describe('a choice', () => {
  it('waits for the end of the turn, and the same session goes on with it', async () => {
    const t = open();
    t.say('Go');
    await soon(() => expect(t.did).toHaveLength(1));
    t.hear({ is: 'thinks' });
    t.one.choose(LARGE);
    t.one.choose(MID);
    expect(t.now()).toMatchObject({ state: 'working', model: { chosen: MID, waits: MID } });
    await new Promise((r) => setTimeout(r, 30));
    expect(t.uses()).toEqual([]);
    t.hear({ is: 'rests' });
    expect(t.one.idle()).toBe(false);
    await soon(() => expect(t.now().model).toEqual({ chosen: MID }));
    expect([t.uses(), t.orders.length, t.did.includes('end')]).toEqual([['use mid xhigh'], 1, false]);
    await soon(() => expect(t.now().size?.model).toBe('mid'));
  });
  it('holds at once at rest, before the words that come after it, and after a new start', async () => {
    const t = open();
    await resting(t);
    t.one.choose(MID);
    t.say('And now');
    await soon(() => expect(t.did.at(-1)).toMatch(/And now/));
    expect(t.did.at(-2)).toBe('use mid xhigh');
    t.hear({ is: 'says', words: 'Yes.' });
    t.hear({ is: 'rests' });
    t.one.end();
    const later = open();
    expect(later.now()).toEqual({ state: 'asleep', atWork: [], asked: [], model: { chosen: MID }, account: { id: 'standard' } });
    later.one.say('Again', { id: 'm-0000000000aa' });
    await soon(() => expect(later.did).toHaveLength(1));
    expect(later.orders[0]).toMatchObject({ resume: 's-1', ...MID });
    expect(later.uses()).toEqual([]);
  });
  it('made asleep wakes nobody: a new talk begins with it, an old one is changed before the words', async () => {
    const t = open(100, 'large');
    t.one.choose(MID);
    await new Promise((r) => setTimeout(r, 30));
    expect(t.orders).toHaveLength(0);
    await resting(t);
    expect([t.orders[0].model, t.orders[0].effort, t.uses()]).toEqual(['mid', 'xhigh', []]);
    t.one.end();
    const later = open();
    later.one.choose(LARGE);
    later.one.say('Again', { id: 'm-0000000000aa' });
    await soon(() => expect(later.did).toHaveLength(2));
    expect([later.orders[0].model, later.did[0]]).toEqual(['mid', 'use large high']);
  });
  it('that holds less than the talk is long is taken back, and the talk stays whole', async () => {
    const t = open(400);
    await resting(t);
    t.one.choose(MID);
    await soon(() => expect(t.one.read().at(-1)?.words).toMatch(/was not changed: Too small for this chat/));
    expect(t.uses()).toEqual(['use mid xhigh', 'use large low']);
    await soon(() => expect([t.now().model, t.now().size?.model, pairFile(f.root).read()]).toEqual([undefined, 'large', {}]));
  });
  it('that Claude Code does not take is taken back too', async () => {
    const t = open();
    await resting(t);
    t.fail();
    t.one.choose(MID);
    await soon(() => expect(t.one.read().at(-1)?.words).toBe("The director's model was not changed: Model not found."));
    expect(t.now().model).toBeUndefined();
  });
  it('holds nobody up where the program does not answer', async () => {
    const said: string[] = [];
    const file = pairFile(f.root);
    file.write({ chosen: MID, ran: LARGE });
    const never = () => new Promise<never>(() => {});
    await pairs({ file, show: () => {}, say: (w) => said.push(w), patience: 5 }).settle({ size: never, use: never } as unknown as Session);
    expect([said.length, file.read()]).toEqual([1, { chosen: LARGE, ran: LARGE }]);
  });
});

it('has two doors, and the second only opens to the page', async () => {
  const t = open();
  const door = directorDoor(f.root, t.one as never, { models: async () => ({ told: TOLD, holds: HOLDS }) });
  const guard: Door = { port: 0 };
  const server = serve({ ...context(f.root), director: door }, guard);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  guard.port = (server.address() as AddressInfo).port;
  const at = `http://127.0.0.1:${guard.port}/api/director/`;
  const post = async (body: object, token = door.token) => { const r = await fetch(`${at}model`, { method: 'POST', headers: { 'content-type': 'application/json', origin: `http://127.0.0.1:${guard.port}`, [TOKEN_HEADER]: token }, body: JSON.stringify(body) }); return [r.status, await r.json()]; };
  try {
    expect(await (await fetch(`${at}models`)).json()).toMatchObject({ models: [{ id: 'large' }, { id: 'mid' }, { id: 'old' }], takes: 'next-words' });
    expect((await post(MID, 'x'))[0]).toBe(403);
    expect(await post({ model: 'mid', effort: 'none' })).toEqual([400, { error: 'Mid 1 does not have that effort' }]);
    expect(existsSync(ownFile(f.root, DIR.cache, 'model.json'))).toBe(false);
    expect(await post(MID)).toMatchObject([200, { chosen: MID, waits: MID }]);
  } finally { server.close(); }
});
