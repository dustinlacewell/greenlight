/** Planned events: when they are due, that each is handed out once, and what the page may change. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { When } from '../shared/at-work.ts';
import type { News, Standing } from '../shared/director.ts';
import { dueWords, keepThePlans } from '../server/planned/keep.ts';
import { paused, takeDue, type Plan } from '../server/planned/plans.ts';
import { changePlans, handOut, hasPlans, listPlans, plansFile, turnEnded } from '../server/planned/store.ts';
import { nextAfter, readWhen, whenWords } from '../server/planned/when.ts';
import { fixture } from './fixture.ts';

const HOUR = 3600_000;
const before = process.env.TZ;
beforeAll(() => { process.env.TZ = 'Europe/Berlin'; });
afterAll(() => { if (before === undefined) delete process.env.TZ; else process.env.TZ = before; });
const at = (text: string) => Date.parse(text);
const daily: When = { every: 'day', at: '09:00' };

describe('the next time', () => {
  it('is after the given one, never at it', () => {
    expect(nextAfter(daily, at('2027-03-02T07:59:59Z'))).toBe(at('2027-03-02T08:00Z'));
    expect(nextAfter(daily, at('2027-03-02T08:00Z'))).toBe(at('2027-03-03T08:00Z'));
    expect(nextAfter({ every: 'once', on: '2027-03-02', at: '09:00' }, at('2027-03-02T08:00Z'))).toBeUndefined();
    expect(nextAfter({ every: 'hour', minute: 15 }, at('2027-03-02T08:15Z'))).toBe(at('2027-03-02T09:15Z'));
    // Tuesday, 2 March: that day of next week, when its time is over
    expect(nextAfter({ every: 'week', days: [2], at: '09:00' }, at('2027-03-02T09:00Z'))).toBe(at('2027-03-09T08:00Z'));
    expect(nextAfter({ every: 'week', days: [1, 7], at: '09:00' }, at('2027-03-02T09:00Z'))).toBe(at('2027-03-07T08:00Z'));
  });
  it('stays at the same time of the day when summer time begins and ends', () => {
    expect(nextAfter(daily, at('2027-03-27T08:00Z'))).toBe(at('2027-03-28T07:00Z'));
    expect(nextAfter(daily, at('2027-10-30T07:00Z'))).toBe(at('2027-10-31T08:00Z'));
  });
  it('comes once where the clocks jump over it, and once where it comes twice', () => {
    const night: When = { every: 'day', at: '02:30' };
    expect(nextAfter(night, at('2027-03-27T12:00Z'))).toBe(at('2027-03-28T01:30Z'));
    expect(nextAfter(night, at('2027-03-28T01:30Z'))).toBe(at('2027-03-29T00:30Z'));
    expect(nextAfter(night, at('2027-10-30T12:00Z'))).toBe(at('2027-10-31T00:30Z'));
    expect(nextAfter(night, at('2027-10-31T00:30Z'))).toBe(at('2027-11-01T01:30Z'));
    expect(nextAfter({ every: 'hour', minute: 30 }, at('2027-10-31T00:30Z'))).toBe(at('2027-10-31T01:30Z'));
  });
  it('is said, and what is none is not believed', () => {
    expect([daily, { every: 'week', days: [1, 4], at: '09:00' }, { every: 'hour', minute: 1 }].map((w) => whenWords(w as When)))
      .toEqual(['every day at 09:00', 'every Monday and Thursday at 09:00', 'every hour, 1 minute past']);
    for (const bad of [null, {}, { every: 'day' }, { every: 'day', at: '9:00' }, { every: 'hour', minute: 60 }, { every: 'week', days: [], at: '09:00' }, { every: 'week', days: [8], at: '09:00' }, { every: 'once', on: '2027-02-30', at: '09:00' }]) expect(readWhen(bad)).toBeUndefined();
  });
});

describe('what is due', () => {
  const start = at('2027-03-02T07:00Z');
  const plan: Plan = { id: 'p-1', title: 'The night', words: 'Look.', when: daily, from: start };
  it('many missed ones are one, and it is said that it comes late', () => {
    const now = start + 72 * HOUR;
    const { due, plans } = takeDue([plan], now);
    expect(due).toMatchObject([{ late: true, at: start + HOUR }]);
    expect(dueWords(due[0])).toMatch(/comes late, and only once[\s\S]*<planned title="The night">\nLook\./);
    expect(takeDue(plans, now).due).toEqual([]);
  });
  it('the same list where nothing is due, and an unknown one is left there', () => {
    const plans = [plan, { id: 'p-2', when: { every: 'moon' } } as unknown as Plan];
    expect(takeDue(plans, start).plans).toBe(plans);
    expect(takeDue(plans, start + HOUR).plans).toHaveLength(2);
  });
  it('a pause is not made up for', () => {
    const rests = paused([plan], { id: 'p-1', paused: true }, start);
    expect(takeDue(rests, start + 50 * HOUR).due).toEqual([]);
    expect(takeDue(paused(rests, { id: 'p-1', paused: false }, start + 50 * HOUR), start + 50 * HOUR).due).toEqual([]);
  });
  it('a clock that was far ahead does not silence it', () => {
    const { plans } = takeDue([{ ...plan, from: start + 9000 * HOUR }], start);
    expect(takeDue(plans, start + HOUR).due).toHaveLength(1);
  });
  it('one that is over goes after a week', () => {
    const over: Plan = { ...plan, when: { every: 'once', on: '2027-03-01', at: '09:00' }, last: { at: start, how: 'done' } };
    expect([takeDue([over], start + HOUR).plans, takeDue([over], start + 200 * HOUR).plans].map((l) => l.length)).toEqual([1, 0]);
  });
});

describe('on the disk', () => {
  let f: ReturnType<typeof fixture>;
  let ends: (() => void)[];
  beforeEach(() => { f = fixture(); ends = []; });
  afterEach(() => { for (const end of ends) end(); f.remove(); });
  const start = at('2027-03-02T07:00Z');
  const add = () => changePlans(f.root, 'add', { title: 'The night', words: 'Look.', when: daily }, start)!;

  it('is added, changed, paused and dropped', () => {
    expect([hasPlans(f.root), listPlans(f.root)]).toEqual([false, []]);
    const { id, next } = add();
    expect([next, hasPlans(f.root)]).toEqual([start + HOUR, true]);
    expect(changePlans(f.root, 'change', { id, title: 'Another' }, start)).toMatchObject({ title: 'Another', words: 'Look.', next });
    expect(changePlans(f.root, 'pause', { id, paused: true }, start)).toMatchObject({ paused: true });
    expect(hasPlans(f.root)).toBe(false);
    expect(changePlans(f.root, 'drop', { id }, start)).toBeUndefined();
    expect(() => changePlans(f.root, 'drop', { id }, start)).toThrow('not planned any more');
    expect(() => changePlans(f.root, 'add', { title: 'x', words: 'y', when: { every: 'once', on: '2027-03-01', at: '09:00' } }, start)).toThrow('is over');
  });
  it('a page that cannot be read is not written over', () => {
    add();
    writeFileSync(plansFile(f.root), '{"eve');
    expect(add).toThrow('cannot be read');
    expect(readFileSync(plansFile(f.root), 'utf8')).toBe('{"eve');
    expect(hasPlans(f.root)).toBe(false);
  });
  it('whoever asks second gets nothing', () => {
    add();
    expect([handOut(f.root, start + HOUR).length, handOut(f.root, start + HOUR).length]).toEqual([1, 0]);
    turnEnded(f.root);
    expect(listPlans(f.root)[0].last).toEqual({ at: start + HOUR, how: 'done' });
  });

  it('two programs hand it out once, also after a new start, and see how the turn ended', async () => {
    add();
    let now = start;
    let hear = (_: News) => {};
    const said: string[] = [];
    const keep = () => ends.push(keepThePlans({ root: f.root, tell: (w) => said.push(w), listen: (h) => { hear = h; return { stop() {} }; }, look: 5, now: () => now }));
    const stands = (standing: Partial<Standing>) => hear({ standing: { state: 'resting', atWork: [], asked: [], ...standing } });
    const wait = () => new Promise((r) => setTimeout(r, 60));
    keep(); keep();
    await wait();
    expect(said).toEqual([]);
    now += HOUR;
    await vi.waitFor(() => expect(said).toHaveLength(1));
    keep();
    await wait();
    expect(said).toHaveLength(1);
    // News of a director that rests, before the turn has begun, is not its end.
    stands({});
    await wait();
    expect(listPlans(f.root)[0].last?.how).toBe('handed');
    stands({ state: 'working' });
    stands({});
    stands({ trouble: { kind: 'limit', words: 'The plan is used up.' } });
    await wait();
    expect(listPlans(f.root)[0].last).toMatchObject({ how: 'failed', why: 'The plan is used up.' });
  });
  it('nothing is written where nothing is planned', async () => {
    ends.push(keepThePlans({ root: f.root, tell() {}, listen: () => ({ stop() {} }), look: 5 }));
    await new Promise((r) => setTimeout(r, 40));
    expect(existsSync(plansFile(f.root))).toBe(false);
  });
});
