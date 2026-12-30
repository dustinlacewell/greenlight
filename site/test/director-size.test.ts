/** How full the talk's memory is: when it is asked for, how it is made shorter, and that none of it passes for words of the talk. */
import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Standing } from '../shared/director.ts';
import { nothingHeld, sizeIn, told } from '../server/director/claude.ts';
import { director } from '../server/director/director.ts';
import { keptIn, talkFile, talkIn } from '../server/director/keep.ts';
import type { Heard, Order } from '../server/director/runner.ts';
import { chosenIn, isWindow, shorterWords } from '../server/director/size.ts';
import { fixture } from './fixture.ts';

const soon = <T,>(what: () => T) => vi.waitFor(what, { timeout: 3000 });
let f: ReturnType<typeof fixture>;
let ends: (() => void)[];
beforeEach(() => { f = fixture(); ends = []; });
afterEach(() => { for (const end of ends) end(); f.remove(); });

function open() {
  const did: string[] = [];
  const orders: Order[] = [];
  let hear!: (h: Heard) => void;
  let used: number | Error = 50_000;
  let now = 1_000_000;
  const one = director({ root: f.root, talk: talkIn(f.root), kept: keptIn(f.root), model: '', file: talkFile(), instructions: () => '', now: () => new Date(now),
    runner: async (order, h) => {
      hear = h;
      orders.push(order);
      return { send: () => { did.push('words'); }, async stop() {}, async stopOne() {}, async use() {}, async letGo() {}, end() { did.push('end'); }, compact: () => { did.push('compact'); },
        async size() { did.push('size'); if (used instanceof Error) throw used; return { used, most: 200_000, window: 180_000 }; } };
    } });
  ends.push(one.end);
  let standing: Standing = one.listen((n) => { if (n.standing) standing = n.standing; }).standing;
  return { one, orders, did, hear: (h: Heard) => hear(h), now: () => standing, later: (ms: number) => { now += ms; }, full: (n: number | Error) => { used = n; },
    count: (what: string) => did.filter((d) => d === what).length, begin: async (n = 1) => { one.say('Go', { id: `m-00000000000${n}` }); await soon(() => expect(did).toContain('words')); } };
}

it('a window is a whole number between the least and the limit, or none', () => {
  expect([null, 100_000, 200_000].map((v) => isWindow(v, 200_000))).toEqual([true, true, true]);
  expect([99_999, 200_001, 150_000.5, '150000', undefined, NaN].map((v) => isWindow(v, 200_000))).toEqual(Array(6).fill(false));
});

describe('the size', () => {
  it('is asked for after each turn, and at most every 30 seconds in one', async () => {
    const t = open();
    await t.begin();
    t.hear({ is: 'thinks' });
    t.hear({ is: 'thinks' });
    await soon(() => expect(t.now().size).toEqual({ used: 50_000, most: 200_000, window: 180_000 }));
    expect(t.count('size')).toBe(1);
    t.later(31_000);
    t.full(60_000);
    t.hear({ is: 'did', id: 'x', wrong: false, text: '' });
    await soon(() => expect(t.now().size?.used).toBe(60_000));
    t.hear({ is: 'rests' });
    expect(t.count('size')).toBe(3);
  });
  it('is not known where it cannot be asked for, or nobody is there', async () => {
    const t = open();
    await t.begin();
    t.hear({ is: 'rests' });
    await soon(() => expect(t.now().size).toBeDefined());
    t.full(new Error('no such question'));
    t.hear({ is: 'rests' });
    await soon(() => expect(t.now().size).toBeUndefined());
    t.full(1);
    t.hear({ is: 'rests' });
    await soon(() => expect(t.now().size).toBeDefined());
    t.hear({ is: 'ended', text: '' });
    expect(t.now().size).toBeUndefined();
  });
  it('is read from what the program answers', () => {
    const answer = { totalTokens: 76_000, autoCompactThreshold: 167_000, isAutoCompactEnabled: true, model: 'a-model' };
    expect(sizeIn(answer, { effort: 'high', most: 200_000 })).toEqual({ used: 76_000, window: 167_000, most: 200_000, model: 'a-model', effort: 'high' });
    expect(sizeIn({ ...answer, isAutoCompactEnabled: false })).toEqual({ used: 76_000, model: 'a-model' });
  });
});

describe('the window they choose', () => {
  it('opens the same session anew with it as soon as nothing is in hand, and holds after a new start', async () => {
    const t = open();
    await t.begin();
    t.hear({ is: 'session', id: 's-1' });
    t.hear({ is: 'says', words: 'Good morning.' });
    t.hear({ is: 'atWork', list: [{ id: 'a', what: 'paint the quay', maker: true }] });
    t.one.compactAt(150_000);
    t.hear({ is: 'rests' });
    await soon(() => expect(t.now().size?.chosen).toBe(150_000));
    expect([t.orders.length, t.count('end')]).toEqual([1, 0]);
    t.hear({ is: 'atWork', list: [] });
    await soon(() => expect(t.orders).toHaveLength(2));
    expect([t.orders[1].resume, t.orders[1].compactAt, t.count('end'), t.count('words')]).toEqual(['s-1', 150_000, 1, 1]);
    await soon(() => expect(t.now()).toMatchObject({ state: 'resting', size: { chosen: 150_000 } }));
    t.hear({ is: 'rests' });
    await new Promise((r) => setTimeout(r, 30));
    expect(t.orders).toHaveLength(2);
    t.one.end();
    const later = open();
    await later.begin(2);
    expect([later.orders[0].compactAt, chosenIn(f.root).read()]).toEqual([150_000, 150_000]);
    later.one.compactAt(null);
    expect(chosenIn(f.root).read()).toBeUndefined();
  });
});

describe('making it shorter', () => {
  it('waits for the end of the turn, is done once, and says so in one line', async () => {
    const t = open();
    await t.begin();
    t.hear({ is: 'thinks' });
    await soon(() => expect(t.now().size).toBeDefined());
    t.one.compact();
    t.one.compact();
    await soon(() => expect(t.now().size?.compacting).toBe(true));
    expect(t.count('compact')).toBe(0);
    t.hear({ is: 'rests' });
    expect([t.count('compact'), t.now().state, t.now().doing]).toEqual([1, 'working', 'Makes its memory shorter']);
    t.hear({ is: 'compacting', on: true });
    t.one.compact();
    t.full(38_000);
    t.hear({ is: 'compacted', from: 412_000, to: 9_000 });
    t.hear({ is: 'rests' });
    await soon(() => expect(t.now().size).toEqual({ used: 38_000, most: 200_000, window: 180_000 }));
    expect([t.count('compact'), t.now().state]).toEqual([1, 'resting']);
    await soon(() => expect(t.one.read().map((s) => `${s.who}: ${s.words}`)).toEqual(['patron: Go', "site: The director's memory was made shorter: 412k to 38k."]));
  });
  it('goes at once at rest, and after a new start of the program in the old session', async () => {
    const first = open();
    first.one.compact();
    await new Promise((r) => setTimeout(r, 30));
    expect(first.orders).toHaveLength(0);
    await first.begin();
    first.hear({ is: 'session', id: 's-1' });
    first.hear({ is: 'says', words: 'Good morning.' });
    first.hear({ is: 'rests' });
    first.one.end();
    const t = open();
    t.one.compact();
    t.one.compact();
    await soon(() => expect(t.count('compact')).toBe(1));
    expect([t.orders[0].resume, t.one.idle(), t.count('words')]).toEqual(['s-1', false, 0]);
    t.hear({ is: 'compacting', on: false, failed: 'Not enough messages' });
    t.hear({ is: 'rests' });
    expect([t.now().state, t.one.read().at(-1)?.words]).toEqual(['resting', "The director's memory was not made shorter: Not enough messages"]);
    t.one.compact();
    await soon(() => expect(t.count('compact')).toBe(2));
  });
  it('is given up with a turn that broke off, whose trouble stays to be read', async () => {
    const t = open();
    await t.begin();
    t.hear({ is: 'thinks' });
    t.one.compact();
    await new Promise((r) => setTimeout(r, 30));
    t.hear({ is: 'trouble', error: 'rate_limit', text: '' });
    expect([t.count('compact'), t.now().state, t.now().trouble?.kind]).toEqual([0, 'resting', 'limit']);
  });
  it('is told when it comes by itself, also without the second number', () => expect(shorterWords({ is: 'compacted', from: 180_400 })).toBe("The director's memory was made shorter."));
  it('is nobody\'s word: neither what is sent for it nor what the program answers', () => {
    const says = (model: string) => ({ type: 'assistant', parent_tool_use_id: null, message: { model, content: [{ type: 'text', text: 'Compacted.' }] } }) as unknown as SDKMessage;
    const held = { ...nothingHeld(), compacts: true };
    expect(told(says('<synthetic>'), held)).toEqual([]);
    expect(told(says('a-model'), held).map((h) => h.is)).toEqual(['works', 'says']);
    const system = (more: object) => told({ type: 'system', ...more } as unknown as SDKMessage, held);
    expect([system({ subtype: 'status', status: 'compacting' }), system({ subtype: 'status', status: null, compact_result: 'failed', compact_error: 'no' }), system({ subtype: 'status', status: 'requesting' }),
      system({ subtype: 'compact_boundary', compact_metadata: { trigger: 'auto', pre_tokens: 9, post_tokens: 2 } })]).toEqual([[{ is: 'compacting', on: true }], [{ is: 'compacting', on: false, failed: 'no' }], [], [{ is: 'compacted', from: 9, to: 2 }]]);
  });
});
