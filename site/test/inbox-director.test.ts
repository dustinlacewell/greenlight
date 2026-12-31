/** The inbox with the true director and a session that only plays one. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { director } from '../server/director/director.ts';
import { openBox } from '../server/director/inbox/box.ts';
import { readInbox } from '../server/director/inbox/file.ts';
import { keptIn, talkIn } from '../server/director/keep.ts';
import { talkFile } from '../shared/folders.ts';
import type { Heard, Runner } from '../server/director/runner.ts';
import { fixture } from './fixture.ts';

const soon = <T,>(what: () => T) => vi.waitFor(what, { timeout: 3000 });
let f: ReturnType<typeof fixture>;
let ends: (() => void)[];
beforeEach(() => { f = fixture(); ends = []; });
afterEach(() => { for (const end of ends) end(); f.remove(); vi.restoreAllMocks(); });

function open() {
  const w = { sent: [] as string[], can: true, clock: 1_000_000, hear: (_: Heard) => {}, box: undefined as unknown as ReturnType<typeof openBox>, one: undefined as unknown as ReturnType<typeof director> };
  const runner: Runner = async (_, hear) => {
    if (!w.can) throw new Error('not logged in');
    w.hear = hear;
    return { send: (words) => { w.sent.push(words); }, async stop() {}, async stopOne() {}, async use() {}, async letGo() {}, async size() { return undefined; }, compact() {}, end() {} };
  };
  w.box = openBox(f.root, () => w.clock);
  w.one = director({ root: f.root, talk: talkIn(f.root), kept: keptIn(f.root), model: '', file: talkFile(), instructions: () => '', box: w.box, runner });
  ends.push(w.one.end);
  return w;
}
const verdict = { id: 'verdict:opening:2027-03-02 14:03:a.mp4', from: 'page' as const, words: 'verdict, loved: "x" a.mp4', at: 1 };
const arrives = async (w: ReturnType<typeof open>) => { await w.box.apply({ is: 'came', wakes: [verdict] }); w.one.look(); };

it('loses no verdict that was given while no session could start', async () => {
  const w = open(); w.can = false;
  await arrives(w);
  await soon(() => expect(w.one.idle()).toBe(true));
  expect([w.sent, readInbox(f.root).items.map((i) => i.state)]).toEqual([[], ['waits']]);
  // Not tried again every few seconds.
  w.one.look();
  expect(w.one.idle()).toBe(true);
  w.can = true; w.clock += 61_000; w.one.look();
  await soon(() => expect(w.sent.join()).toContain('verdict, loved'));
});
it('keeps it on the disk until the turn that got it has ended', async () => {
  const w = open();
  await arrives(w);
  await soon(() => expect(w.sent).toHaveLength(1));
  expect(readInbox(f.root).items.map((i) => i.state)).toEqual(['handed']);
  w.hear({ is: 'rests' });
  await soon(() => expect(Object.keys(readInbox(f.root).done)).toEqual([verdict.id]));
  expect(readInbox(f.root).items).toEqual([]);
});
it('hands it over again after its program ended between handing it and the end, and says so', async () => {
  const a = open();
  await arrives(a);
  await soon(() => expect(a.sent).toHaveLength(1));
  const b = open();
  b.one.wake();
  await soon(() => expect(b.sent).toHaveLength(1));
  expect(b.sent[0]).toMatch(/You may have had this before[\s\S]*verdict, loved/);
  b.hear({ is: 'rests' });
  await soon(() => expect(readInbox(f.root).items).toEqual([]));
  const c = open();
  c.one.wake();
  await new Promise((r) => setTimeout(r, 50));
  expect(c.sent).toEqual([]);
});
it('waits with it when the turn breaks at the limit, and hands it over after the reset', async () => {
  const w = open();
  await arrives(w);
  await soon(() => expect(w.sent).toHaveLength(1));
  w.hear({ is: 'trouble', error: 'rate_limit', text: '', until: w.clock + 3600_000 });
  await soon(() => expect(readInbox(f.root).items.map((i) => i.state)).toEqual(['waits']));
  w.one.look();
  expect(w.one.idle()).toBe(true);
  w.clock += 3600_000 + 61_000; w.one.look();
  await soon(() => expect(w.sent).toHaveLength(2));
  expect(w.sent[1]).toContain('the usage limit was reached');
});
it('takes what was sent in the middle of a turn for done only once it was taken up', async () => {
  const w = open();
  w.one.say('Go', { id: 'm-000000000001' });
  await soon(() => expect(w.sent).toHaveLength(1));
  await arrives(w);
  await soon(() => expect(w.sent).toHaveLength(2));
  w.hear({ is: 'rests' });
  await new Promise((r) => setTimeout(r, 30));
  expect(readInbox(f.root).items.map((i) => i.state)).toEqual(['handed']);
  w.hear({ is: 'thinks', anew: true });
  w.hear({ is: 'rests' });
  await soon(() => expect(readInbox(f.root).items).toEqual([]));
});
it('says in the talk what was put aside for good', async () => {
  const w = open();
  await arrives(w);
  for (let i = 1; i <= 3; i++) {
    await soon(() => expect(w.sent).toHaveLength(i));
    w.hear({ is: 'trouble', error: '', text: 'it fell' });
    await soon(() => expect(readInbox(f.root).items.every((x) => x.state === 'waits')).toBe(true));
    w.clock += 6 * 60_000; w.one.look();
  }
  await soon(() => expect(w.one.read().map((s) => s.words).join()).toContain('not handed over again'));
});
it('goes on with their words when the inbox cannot be read', async () => {
  const w = open();
  await new Promise((r) => setTimeout(r, 10));
  writeFileSync(join(f.root, 'cache'), 'a file where a folder should be');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  w.one.note('nothing');
  expect(w.one.read().map((s) => s.who)).toEqual(['site']);
});
