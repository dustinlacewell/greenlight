/** The one list of what wakes the director: a thing leaves it only when a turn that had it has ended well. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openBox } from '../server/director/inbox/box.ts';
import { inboxFile, readInbox } from '../server/director/inbox/file.ts';
import { due, EMPTY, step, type Wake } from '../server/director/inbox/inbox.ts';
import { pagesCame } from '../server/director/inbox/pages.ts';
import { wordsOf } from '../server/director/inbox/words.ts';
import { fixture } from './fixture.ts';

let f: ReturnType<typeof fixture>;
beforeEach(() => { f = fixture(); });
afterEach(() => { f.remove(); vi.restoreAllMocks(); });
const wake = (id: string, from: Wake['from'] = 'page', at = 1): Wake => ({ id, from, at, words: `words of ${id}` });

/** A box, a clock, and an ear that is there or not. */
function world() {
  const w = { sent: [] as string[], can: true, clock: 1_000_000, box: undefined as unknown as ReturnType<typeof openBox> };
  w.box = openBox(f.root, () => w.clock);
  return w;
}
type World = ReturnType<typeof world>;
async function look(w: World) {
  if (!w.can) return;
  const taken = await w.box.take();
  if (taken) w.sent.push(taken.words);
}
async function offer(w: World, ...wakes: Wake[]) { await w.box.apply({ is: 'came', wakes }); await look(w); }
async function ended(w: World, broke?: Parameters<World['box']['ended']>[0]) { await w.box.ended(broke); await look(w); }

it('hands a verdict over when a session can be had, though none could when it was given', async () => {
  const w = world(); w.can = false;
  await offer(w, wake('verdict:1'));
  expect(w.sent).toHaveLength(0);
  w.can = true; await look(w);
  expect(w.sent[0]).toContain('verdict:1');
});
it('takes the same thing found again, in other words, for no new thing', async () => {
  const w = world();
  await offer(w, wake('v')); await ended(w);
  await offer(w, { ...wake('v'), words: 'the same verdict, worded anew by a newer version' });
  expect(w.sent).toHaveLength(1);
});
it('gives again what a program that fell had handed over, and says so', async () => {
  const a = world();
  await offer(a, wake('v'));
  const b = world(); await look(b);
  expect(b.sent[0]).toMatch(/^\[You may have had this before/);
});
it('counts the limit against nothing: it waits for the reset, as often as it must', async () => {
  const w = world(); await offer(w, wake('v'));
  for (let i = 0; i < 6; i++) {
    await ended(w, { why: 'limit', kind: 'limit', until: w.clock + 3600_000 });
    expect(w.sent, 'not before the reset').toHaveLength(i + 1);
    w.clock += 3600_000 + 61_000; await look(w);
    expect(w.sent).toHaveLength(i + 2);
  }
});
it('puts aside what breaks three turns, with its reason, and holds up no other', async () => {
  const w = world(); await offer(w, wake('bad'));
  for (let i = 0; i < 3; i++) { await ended(w, { why: 'it fell' }); w.clock += 6 * 60_000; await look(w); }
  expect(readInbox(f.root).failed.map((x) => x.id)).toEqual(['bad']);
  await offer(w, wake('good'));
  expect(w.sent.at(-1)).toContain('good');
});
it("puts the patron's own words first", () => {
  expect(due(step(EMPTY, { is: 'came', wakes: [wake('h', 'hour', 1), wake('m', 'message', 2)] }), 9).map((i) => i.id)).toEqual(['m', 'h']);
});
it('writes nothing where nothing is new', () => {
  const one = step(EMPTY, { is: 'came', wakes: [wake('v')] });
  expect(step(one, { is: 'came', wakes: [wake('v')] })).toBe(one);
});

it('waits out a signed-out login, and tries at once when asked to', async () => {
  const w = world(); await offer(w, wake('v'));
  for (let i = 0; i < 5; i++) { await ended(w, { why: 'signed out', kind: 'login' }); await w.box.hurry(); await look(w); }
  expect([w.sent.length, readInbox(f.root).failed]).toEqual([6, []]);
});
it('tries at once what waited, after a turn that ended well', () => {
  const broken = step(step(step(EMPTY, { is: 'came', wakes: [wake('v')] }), { is: 'handed', ids: ['v'] }), { is: 'ended', now: 9, broke: { why: 'signed out', kind: 'login' } });
  expect([due(broken, 10), due(step(broken, { is: 'ended', now: 10 }), 10).map((i) => i.id)]).toEqual([[], ['v']]);
});
it('puts what was done on the pages under one head', () => {
  const items = ['a', 'b'].map((id) => ({ ...wake(id), state: 'waits' as const, tries: 0 }));
  expect(wordsOf(items).match(/the patron did this/g)).toHaveLength(1);
  expect(wordsOf(items)).toMatch(/\n\nwords of a\nwords of b$/);
});
it('keeps a page that cannot be read aside, begins anew, and tells the director', async () => {
  await offer(world(), wake('v'));
  writeFileSync(inboxFile(f.root), '{"ite');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const w = world(); await look(w);
  expect(w.sent[0]).toMatch(/could not be read/);
  // What was told before is not known any more: the first listing is not told again.
  await w.box.change((inbox) => pagesCame(inbox, [{ id: 'heart:a:1', words: 'heart' }], { lines: [], at: 1 }, 1));
  expect([readInbox(f.root).blind, readInbox(f.root).items.map((i) => i.from)]).toEqual([undefined, ['crew']]);
  const aside = readdirSync(dirname(inboxFile(f.root))).find((n) => n.startsWith('inbox.json.broken-'))!;
  expect(readFileSync(`${dirname(inboxFile(f.root))}/${aside}`, 'utf8')).toBe('{"ite');
});
