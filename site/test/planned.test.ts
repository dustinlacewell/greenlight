/** Planned events: when they are due, that each is handed out once, and what the page may change. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { When } from '../shared/at-work.ts';
import type { News, Standing } from '../shared/director.ts';
import { keepAllowance } from '../server/allowance/file.ts';
import { dueWords, keepThePlans } from '../server/planned/keep.ts';
import { altered, ended, nextOf, paused, takeDue, type Plan } from '../server/planned/plans.ts';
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

describe('a turn that broke off', () => {
  const MINUTE = 60_000;
  const start = at('2027-03-02T07:00Z');
  const once: Plan = { id: 'p-1', title: 'Go on', words: 'Go on.', when: { every: 'once', on: '2027-03-02', at: '09:00' }, from: start };
  const now = start + HOUR;
  const handed = (plans: Plan[], when: number) => { const taken = takeDue(plans, when); expect(taken.due).toHaveLength(1); return taken; };
  const limit = (until?: number) => ({ why: 'The limit.', kind: 'limit' as const, until });

  it('at the limit comes again after each reset, once, and never fails', () => {
    let { plans } = handed([once], now);
    for (const reset of [now + 3 * HOUR, now + 90 * HOUR]) {
      plans = ended(plans, reset - HOUR, limit(reset));
      expect([plans[0].last?.how, nextOf(plans[0])]).toEqual(['again', reset + MINUTE]);
      expect(takeDue(plans, reset).due).toEqual([]);
      const taken = handed(plans, reset + MINUTE);
      expect(dueWords(taken.due[0])).toContain('that turn broke off, so it comes once more');
      plans = taken.plans;
      expect(takeDue(plans, reset + HOUR).due).toEqual([]);
    }
    expect(ended(plans, now + 91 * HOUR)[0]).toMatchObject({ last: { how: 'done' } });
    expect(nextOf(ended(plans, now + 91 * HOUR)[0])).toBeUndefined();
  });
  it('at the limit waits half an hour where no reset is known, or what is told cannot be', () => {
    for (const until of [undefined, now - 1, now + 9000 * HOUR]) expect(nextOf(ended(handed([once], now).plans, now, limit(until))[0])).toBe(now + 30 * MINUTE);
  });
  it('for another reason comes once after five minutes, then it has failed', () => {
    const broke = { why: 'No net.', kind: 'network' as const };
    const first = ended(handed([once], now).plans, now, broke);
    expect(nextOf(first[0])).toBe(now + 5 * MINUTE);
    // The limit in between does not give it another try.
    const second = ended(handed(first, now + 5 * MINUTE).plans, now + 6 * MINUTE, limit(now + HOUR));
    const last = ended(handed(second, now + 2 * HOUR).plans, now + 2 * HOUR, broke);
    expect(last[0].last).toMatchObject({ how: 'failed', why: 'No net.' });
    expect(nextOf(last[0])).toBeUndefined();
  });
  it('holds the other times back until then, and the next day has its own try', () => {
    const hourly: Plan = { ...once, when: { every: 'hour', minute: 0 } };
    const waits = ended(handed([hourly], now).plans, now, limit(now + 5 * HOUR));
    expect(takeDue(waits, now + 4 * HOUR).due).toEqual([]);
    expect(nextOf(handed(waits, now + 5 * HOUR + MINUTE).plans[0])).toBe(now + 6 * HOUR);
    const broke = { why: 'x' };
    const failed = ended(handed(ended(handed([hourly], now).plans, now, broke), now + 5 * MINUTE).plans, now + 6 * MINUTE, broke);
    expect(failed[0].last?.how).toBe('failed');
    expect(ended(handed(failed, now + HOUR).plans, now + HOUR, broke)[0].last?.how).toBe('again');
  });
  it('a new time or a pause over the second try takes it away', () => {
    const waits = ended(handed([{ ...once, when: daily }], now).plans, now, limit(now + HOUR));
    expect(nextOf(altered(waits, { id: 'p-1', when: { every: 'hour', minute: 30 } }, now)[0])).toBe(now + 30 * MINUTE);
    const rests = paused(waits, { id: 'p-1', paused: true }, now);
    expect(nextOf(rests[0])).toBeUndefined();
    expect(nextOf(paused(rests, { id: 'p-1', paused: false }, now + MINUTE)[0])).toBe(now + HOUR + MINUTE);
    expect(nextOf(paused(rests, { id: 'p-1', paused: false }, now + 3 * HOUR)[0])).toBe(now + 24 * HOUR);
  });
});

describe('on the disk', () => {
  let f: ReturnType<typeof fixture>;
  let ends: (() => void)[];
  beforeEach(() => { f = fixture(); ends = []; });
  afterEach(() => { for (const end of ends) end(); f.remove(); });
  const start = at('2027-03-02T07:00Z');
  const add = async () => (await changePlans(f.root, 'add', { title: 'The night', words: 'Look.', when: daily }, start))!;

  it('is added, changed, paused and dropped', async () => {
    expect([hasPlans(f.root), listPlans(f.root)]).toEqual([false, []]);
    const { id, next } = await add();
    expect([next, hasPlans(f.root)]).toEqual([start + HOUR, true]);
    expect(await changePlans(f.root, 'change', { id, title: 'Another' }, start)).toMatchObject({ title: 'Another', words: 'Look.', next });
    expect(await changePlans(f.root, 'pause', { id, paused: true }, start)).toMatchObject({ paused: true });
    expect(hasPlans(f.root)).toBe(false);
    expect(await changePlans(f.root, 'drop', { id }, start)).toBeUndefined();
    await expect(changePlans(f.root, 'drop', { id }, start)).rejects.toThrow('not planned any more');
    await expect(changePlans(f.root, 'add', { title: 'x', words: 'y', when: { every: 'once', on: '2027-03-01', at: '09:00' } }, start)).rejects.toThrow('is over');
  });
  it('a page that cannot be read is not written over', async () => {
    await add();
    writeFileSync(plansFile(f.root), '{"eve');
    await expect(add()).rejects.toThrow('cannot be read');
    expect(readFileSync(plansFile(f.root), 'utf8')).toBe('{"eve');
    expect(hasPlans(f.root)).toBe(false);
  });
  it('whoever asks second gets nothing', async () => {
    await add();
    expect([(await handOut(f.root, start + HOUR)).length, (await handOut(f.root, start + HOUR)).length]).toEqual([1, 0]);
    await turnEnded(f.root, start + HOUR);
    expect(listPlans(f.root)[0].last).toEqual({ at: start + HOUR, how: 'done' });
  });

  it('takes the reset from the last known numbers where Claude did not name it', async () => {
    await add();
    const now = start + HOUR;
    await handOut(f.root, now);
    keepAllowance(f.root, { used: 100, resets: now + 40 * HOUR, five: { used: 100, resets: now + 2 * HOUR } }, now - 3 * HOUR);
    await turnEnded(f.root, now, { why: 'The limit.', kind: 'limit' });
    expect([listPlans(f.root)[0].next, hasPlans(f.root)]).toEqual([now + 40 * HOUR + 60_000, true]);
  });
  it('two programs hand it out once, also after a new start, and see how the turn ended', async () => {
    await add();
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
    stands({ trouble: { kind: 'limit', words: 'The plan is used up.', until: now + 2 * HOUR } });
    await wait();
    expect(listPlans(f.root)[0].last).toMatchObject({ how: 'again', why: 'The plan is used up.' });
    now += 2 * HOUR + 60_000;
    await vi.waitFor(() => expect(said).toHaveLength(2));
    await wait();
    expect(said).toHaveLength(2);
  });
  it('nothing is written where nothing is planned', async () => {
    ends.push(keepThePlans({ root: f.root, tell() {}, listen: () => ({ stop() {} }), look: 5 }));
    await new Promise((r) => setTimeout(r, 40));
    expect(existsSync(plansFile(f.root))).toBe(false);
  });
});
