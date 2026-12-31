/** The director's hour: when it is over, what is handed over, and what of it the patron sees. */
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { director } from '../server/director/director.ts';
import { openBox } from '../server/director/inbox/box.ts';
import { hourIs, hourPage, hourTurn, hourWords } from '../server/director/inbox/hour.ts';
import { QUIET } from '../server/base/quiet.ts';
import { keptIn, talkIn } from '../server/director/keep.ts';
import { talkFile } from '../shared/folders.ts';
import type { Heard } from '../server/director/runner.ts';
import { wayTo } from '../server/director/start.ts';
import { fixture } from './fixture.ts';

const soon = <T,>(what: () => T) => vi.waitFor(what, { timeout: 3000 });
let f: ReturnType<typeof fixture>;
let ends: (() => void)[];
beforeEach(() => { f = fixture(); ends = []; });
afterEach(() => { for (const end of ends) end(); f.remove(); });
const settings = (hour: unknown) => writeFileSync(join(f.root, 'greenlight.json'), JSON.stringify({ director: { hour } }));

it('an hour begins with the first look, and is over once', () => {
  expect([hourIs(undefined, 50, 10), hourIs(60, 50, 10), hourIs(45, 50, 10), hourIs(40, 50, 10), hourIs(1, 50, 10)]).toEqual(['begin', 'begin', 'runs', 'over', 'over']);
});

it('names the page, and says so where it is not there', () => {
  expect(hourWords('crew/hour.md', 'Look at the clock.\n')).toMatch(/an hour has passed[\s\S]*<page path="crew\/hour.md">\nLook at the clock.\n<\/page>/);
  expect(hourWords('crew/hour.md', ' ')).toContain('That page is not there');
});

it('the page is read from the settings as they stand now, and never one outside', () => {
  settings('crew/hour.md');
  expect([hourPage(f.root), wayTo(f.root).owed()]).toEqual(['crew/hour.md', true]);
  for (const none of ['', undefined, 7, '../else.md']) { settings(none); expect(hourPage(f.root)).toBeUndefined(); }
  writeFileSync(join(f.root, 'greenlight.json'), '{"director": {"ho');
  expect(hourPage(f.root)).toBeUndefined();
  rmSync(join(f.root, 'greenlight.json'));
  expect([hourPage(f.root), wayTo(f.root).owed()]).toEqual([undefined, false]);
});

describe('the clock', () => {
  let now = 1_000_000;
  let box: ReturnType<typeof openBox>;
  const look = () => hourTurn(f.root, box, now, 1000);
  const hours = () => box.read().items.map((i) => i.words);
  const told = async () => { await box.take(); await box.ended(); };
  beforeEach(() => { now = 1_000_000; box = openBox(f.root, () => now); });

  it('hands the page over each hour, goes on counting after a new start, and takes many missed hours for one', async () => {
    settings('hour.md');
    writeFileSync(join(f.root, 'hour.md'), 'Look after the card.');
    await look();
    now += 600;
    await look();
    expect(hours()).toEqual([]);
    now += 500;
    box = openBox(f.root, () => now);
    await look();
    expect(hours()).toEqual([expect.stringContaining('Look after the card.')]);
    // Another hour passes while this one waits: still one.
    now += 9000;
    await look();
    expect(hours()).toHaveLength(1);
    await told();
    await look();
    expect(hours()).toEqual([]);
    now += 1100;
    await look();
    expect([hours().length, Object.keys(box.read().done)]).toEqual([1, []]);
  });
  it('stops with the setting, while it runs', async () => {
    settings('hour.md');
    await look();
    settings('');
    now += 5000;
    await look();
    expect(hours()).toEqual([]);
  });
});

describe('the director at the hour', () => {
  function open() {
    const [sent, starts]: [string[], number[]] = [[], []];
    let hear!: (h: Heard) => void;
    const box = openBox(f.root);
    const one = director({ root: f.root, box, talk: talkIn(f.root), kept: keptIn(f.root), model: '', file: talkFile(), instructions: () => '',
      runner: async (_, h) => { hear = h; starts.push(1); return { send: (w) => { sent.push(w); }, async stop() {}, async stopOne() {}, async use() {}, async letGo() {}, async size() { return undefined; }, compact() {}, end() {} }; } });
    ends.push(one.end);
    const hourPasses = async () => { await box.apply({ is: 'came', wakes: [{ id: 'hour:1', from: 'hour', words: 'An hour has passed.', at: 1 }] }); one.look(); };
    return { one, sent, starts, hourPasses, hear: (h: Heard) => hear(h) };
  }
  it('is woken from its sleep, and nothing of it stands in the talk unless it has something to say', async () => {
    const { one, sent, hear, hourPasses } = open();
    await hourPasses();
    expect(one.idle()).toBe(false);
    await soon(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toContain('An hour has passed.');
    hear({ is: 'says', words: QUIET });
    expect(one.read()).toEqual([]);
    hear({ is: 'says', words: `The drive is full.\n\n${QUIET}` });
    hear({ is: 'rests' });
    expect([one.read().map((s) => s.words), one.idle()]).toEqual([['The drive is full.'], true]);
  });
  it('hears it beside its work, and the words it has already are not handed over twice', async () => {
    const { one, sent, starts, hourPasses } = open();
    one.say('Paint', { id: 'm-000000000001' });
    await soon(() => expect(sent).toHaveLength(1));
    await hourPasses();
    await soon(() => expect(sent).toHaveLength(2));
    expect([sent[1], starts.length]).toEqual(['An hour has passed.', 1]);
  });
});
