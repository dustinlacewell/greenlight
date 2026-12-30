/** The director's hour: when it is over, what is handed over, and what of it the patron sees. */
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { director } from '../server/director/director.ts';
import { hourIs, hourPage, hourWords, keepTheHour, QUIET } from '../server/director/hour.ts';
import { keptIn, talkFile, talkIn } from '../server/director/keep.ts';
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
  const said: string[] = [];
  let now = 1_000_000;
  const keep = () => { const end = keepTheHour({ root: f.root, tell: (w) => said.push(w), every: 1000, look: 5, now: () => now }); ends.push(end); return end; };
  const wait = () => new Promise((r) => setTimeout(r, 60));
  beforeEach(() => { said.length = 0; now = 1_000_000; });

  it('hands the page over each hour, goes on counting after a new start, and takes many missed hours for one', async () => {
    settings('hour.md');
    writeFileSync(join(f.root, 'hour.md'), 'Look after the card.');
    const end = keep();
    await wait();
    expect(said).toEqual([]);
    now += 600;
    end();
    keep();
    await wait();
    expect(said).toEqual([]);
    now += 500;
    await soon(() => expect(said).toHaveLength(1));
    expect(said[0]).toContain('Look after the card.');
    now += 9000;
    await wait();
    expect(said).toHaveLength(2);
  });
  it('stops with the setting, while it runs', async () => {
    settings('hour.md');
    keep();
    await wait();
    settings('');
    now += 5000;
    await wait();
    expect(said).toEqual([]);
  });
});

describe('the director at the hour', () => {
  function open() {
    const [sent, starts]: [string[], number[]] = [[], []];
    let hear!: (h: Heard) => void;
    const one = director({ root: f.root, talk: talkIn(f.root), kept: keptIn(f.root), model: '', file: talkFile(), instructions: () => '',
      runner: async (_, h) => { hear = h; starts.push(1); return { send: (w) => { sent.push(w); }, async stop() {}, async stopOne() {}, async letGo() {}, async size() { return undefined; }, async compactAt() {}, compact() {}, end() {} }; } });
    ends.push(one.end);
    return { one, sent, starts, hear: (h: Heard) => hear(h) };
  }
  it('is woken from its sleep, and nothing of it stands in the talk unless it has something to say', async () => {
    const { one, sent, hear } = open();
    one.wakeWith('An hour has passed.');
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
    const { one, sent, starts } = open();
    one.say('Paint', { id: 'm-000000000001' });
    await soon(() => expect(sent).toHaveLength(1));
    one.wakeWith('An hour has passed.');
    await soon(() => expect(sent).toHaveLength(2));
    expect([sent[1], starts.length]).toEqual(['An hour has passed.', 1]);
  });
});
