/** What each source finds, and what the mover takes for done. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openBox } from '../server/director/inbox/box.ts';
import { readInbox } from '../server/director/inbox/file.ts';
import { EMPTY, step } from '../server/director/inbox/inbox.ts';
import { keepInbox } from '../server/director/inbox/keeping.ts';
import { movedPages } from '../server/director/inbox/mover.ts';
import { gonePages, listing, pagesCame, watched, type Said, type Watch } from '../server/director/inbox/pages.ts';
import { wakeSettings } from '../server/director/inbox/settings.ts';
import { standWakes, standTurn, type Stand } from '../server/director/inbox/stand.ts';
import { wayTo } from '../server/director/start.ts';
import { fixture } from './fixture.ts';

const soon = <T,>(what: () => T) => vi.waitFor(what, { timeout: 3000 });
const DAY = 24 * 3600_000;
let f: ReturnType<typeof fixture>;
let ends: (() => void)[];
beforeEach(() => { f = fixture(); ends = []; });
afterEach(() => { for (const end of ends) end(); f.remove(); vi.restoreAllMocks(); });
const settings = (director: object) => writeFileSync(join(f.root, 'greenlight.json'), JSON.stringify({ director }));
const said = (id: string, words = `words of ${id}`, more: Partial<Said> = {}): Said => ({ id, words, ...more });
const waiting = (inbox: { items: { id: string }[] }) => inbox.items.map((i) => i.id);

describe('the mover', () => {
  const all = [said('note:a:1', 'told before'), said('verdict:o:1:on "x"', 'no file', { unnamed: true }), said('heart:a:1', 'new')];
  it('takes for done what watch.json holds and the verdicts that name no file, and is the same twice', () => {
    const once = movedPages(EMPTY, all, { lines: ['told before'], at: 5 }, 100);
    expect(Object.keys(once.done)).toEqual(['note:a:1', 'verdict:o:1:on "x"']);
    expect(movedPages(once, all, { lines: ['told before'], at: 5 }, 200)).toBe(once);
    expect(waiting(pagesCame(once, all, { lines: ['told before'], at: 5 }, 200))).toEqual(['heart:a:1']);
  });
  it('takes all for done where nothing says what was told', () => {
    expect(waiting(pagesCame(EMPTY, all, undefined, 100))).toEqual([]);
  });
  it('takes in what an older copy writes later, also what waits by then', () => {
    const inbox = pagesCame(EMPTY, all, { lines: ['told before'], at: 5 }, 100);
    const later = pagesCame(inbox, [...all, said('file:x:1', 'file: x')], { lines: ['told before', 'new', 'file: x'], at: 6 }, 200);
    expect(waiting(later)).toEqual([]);
    // Once taken in, the same page says no more: a thing of the same words is new.
    expect(waiting(pagesCame(later, [said('file:x:2', 'file: x')], { lines: ['file: x'], at: 6 }, 300))).toEqual(['file:x:2']);
  });
  it('reads a missing or broken watch.json as none', () => {
    expect(watched(f.root)).toBeUndefined();
    f.put('cache/greenlight/watch.json', '[\n "a",');
    expect(watched(f.root)).toBeUndefined();
    f.put('cache/greenlight/watch.json', '["a"]');
    expect(watched(f.root)?.lines).toEqual(['a']);
  });
});

it('forgets what was done only when its page is there without it, and long after', () => {
  const done = step(EMPTY, { is: 'told', ids: ['verdict:one:1:a', 'verdict:two:1:a', 'heart:a:1', 'hour:5'], now: 0 });
  const now = [said('verdict:one:2:b')];
  expect(gonePages(done, now, DAY)).toEqual([]);
  expect(gonePages(done, now, 40 * DAY)).toEqual(['verdict:one:1:a']);
});

it('reads a listing, and nothing else', () => {
  expect(listing('[{"id":"a","words":"b"}]')).toEqual([{ id: 'a', words: 'b' }]);
  for (const no of ['', 'Nothing new.', '[1]', '{"id":"a"}', '[{"id":"a"']) expect(listing(no)).toBeUndefined();
});

describe('everybody on a shot sleeps', () => {
  const row = (scene: string, who: string, closed = false) => ({ scene, stage: 'at work', who, began: 0, limit: 0, due: '', closed });
  const now = 10 * 60_000;
  const stand = (rows: Stand['rows'], asleep: Record<string, number>): Stand => ({
    rows, began: [{ at: 0, job: 'boat', departments: ['motion'] }],
    sleeps: (job) => (job in asleep ? { since: asleep[job], waits: job === 'boat' ? 'the camera' : '' } : undefined),
  });
  it('says who waits for what', () => {
    const [one] = standWakes(stand([row('harbour/boat', 'boat'), row('harbour/boat', 'sound'), row('harbour/boat', 'gone', true), row('-', 'tools')], { boat: 0, sound: 1 }), now);
    expect(one.id).toBe('stand:harbour/boat:boat@0,sound@1');
    expect(one.words).toContain('- motion (boat): the camera\n- no department (sound): did not say');
  });
  it('says nothing while one of them works, or has only just fallen asleep', () => {
    const rows = [row('harbour/boat', 'boat'), row('harbour/boat', 'sound')];
    expect(standWakes(stand(rows, { boat: 0 }), now)).toEqual([]);
    expect(standWakes(stand(rows, { boat: 0, sound: now - 1000 }), now)).toEqual([]);
  });
  it('tells each such stand once, from the pages', async () => {
    const at = Date.parse('2027-03-02T14:00:00');
    f.put('studio/departments/production/open/board.md', '| harbour/boat | at work | boat | 2027-03-02 13:00 | 90 | the fall |\n');
    f.put('cache/greenlight/feed/boat.json', JSON.stringify({ asleep: { since: '2027-03-02T14:00:00', waits: 'the camera' } }));
    let now = at + 3 * 60_000;
    const box = openBox(f.root, () => now);
    await standTurn(f.root, box, now);
    await box.take();
    await box.ended();
    await standTurn(f.root, box, now);
    expect([waiting(box.read()), Object.keys(box.read().done).length]).toEqual([[], 1]);
    // Woken, and asleep again: another stand.
    f.put('cache/greenlight/feed/boat.json', JSON.stringify({ asleep: { since: '2027-03-02T14:10:00', waits: 'the light' } }));
    now = at + 13 * 60_000;
    await standTurn(f.root, box, now);
    expect(waiting(box.read())).toHaveLength(1);
    // It is over before anybody had it.
    f.put('cache/greenlight/feed/boat.json', '{}');
    await standTurn(f.root, box, now);
    expect(waiting(box.read())).toEqual([]);
  });
});

/** Runs all sources, with pages that answer as given. */
function keeping(watch: Watch = async (_, signal) => new Promise((r) => signal.addEventListener('abort', () => r(0)))) {
  const [notes, looks]: [string[], number[]] = [[], []];
  const box = openBox(f.root);
  ends.push(keepInbox({ root: f.root, box, watch, look: 5, rest: 5, director: { look: () => { looks.push(1); }, note: (w) => { notes.push(w); } } }));
  return { box, notes, looks };
}

describe('the pages', () => {
  it('are listened to while the settings say so, and each thing comes once', async () => {
    settings({ hears: true });
    f.put('cache/greenlight/watch.json', '["old"]');
    let calls = 0;
    const { box } = keeping(async (_, signal, listed) => {
      calls++;
      listed([said('note:a:1', 'old'), said('heart:a:1', 'new')]);
      await new Promise((r) => setTimeout(r, 5));
      return signal.aborted ? null : 0;
    });
    await soon(() => expect(calls).toBeGreaterThan(3));
    expect(waiting(box.read())).toEqual(['heart:a:1']);
  });
  it('are left alone while it is switched off', async () => {
    settings({ hears: false });
    let calls = 0;
    keeping(async () => { calls++; return 1; });
    await new Promise((r) => setTimeout(r, 40));
    expect(calls).toBe(0);
    settings({ hears: true });
    await soon(() => expect(calls).toBeGreaterThan(0));
  });
  it('tells the same trouble once', async () => {
    settings({ hears: true });
    const told = vi.spyOn(console, 'error').mockImplementation(() => {});
    let calls = 0;
    keeping(async () => { calls++; return 2; });
    await soon(() => expect(calls).toBeGreaterThan(3));
    expect(told).toHaveBeenCalledTimes(1);
    expect(told.mock.calls[0].join(' ')).toContain('ended with 2');
  });
});

describe('a setting that is refused', () => {
  it('is said once, with its sentence', async () => {
    settings({ hears: 'yes', hour: 'hour.md' });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { notes } = keeping();
    await soon(() => expect(notes).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 40));
    expect(notes).toEqual([expect.stringContaining('director.hears in greenlight.json must be true or false')]);
  });
  it('leaves nothing to start the program for', () => {
    settings({ hears: true });
    expect([wakeSettings(f.root).hears, wayTo(f.root).owed()]).toEqual([true, true]);
    settings({ hears: 'yes' });
    expect([wakeSettings(f.root).refused?.length! > 0, wayTo(f.root).owed()]).toEqual([true, false]);
  });
});

it('the program is owed while something lies in the inbox', async () => {
  const box = openBox(f.root);
  expect(wayTo(f.root).owed()).toBe(false);
  await box.apply({ is: 'came', wakes: [{ id: 'x', from: 'page', words: 'x', at: 1 }] });
  expect([wayTo(f.root).owed(), readInbox(f.root).items.length]).toEqual([true, 1]);
});
