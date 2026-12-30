/** Planned events: when they are due, that each is handed out once, and what the page may change. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { When } from '../../core/formats/planned.ts';
import { keepAllowance } from '../server/allowance/file.ts';
import { openBox } from '../server/director/inbox/box.ts';
import { dueWords, planTurn } from '../server/director/inbox/plans.ts';
import { paused, takeDue } from '../../core/rules/plans.ts';
import { type Plan } from '../../core/formats/planned.ts';
import { changePlans, hasPlans, listPlans, plansFile } from '../server/planned/store.ts';
import { nextAfter, readWhen, whenWords } from '../../core/formats/planned.ts';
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
  beforeEach(() => { f = fixture(); });
  afterEach(() => f.remove());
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
  /** The inbox of one program, with its own clock. */
  function program() {
    const p = { now: start + HOUR, box: undefined as unknown as ReturnType<typeof openBox> };
    p.box = openBox(f.root, () => p.now);
    return { p, look: () => planTurn(f.root, p.box, p.now), ids: () => p.box.read().items.map((i) => i.id), last: () => listPlans(f.root)[0].last };
  }

  it('hands each run out once, also after a new start, and says how its turn ended', async () => {
    const { id } = await add();
    const { p, look, ids, last } = program();
    await look();
    await look();
    expect([ids(), last()?.how]).toEqual([[`plan:${id}:${start + HOUR}`], 'handed']);
    expect((await p.box.take())?.words).toContain('<planned title="The night">');
    await p.box.ended();
    await look();
    expect([ids(), last(), p.box.read().done]).toEqual([[], { at: start + HOUR, due: start + HOUR, how: 'done' }, {}]);
    const again = program();
    await again.look();
    expect(again.ids()).toEqual([]);
  });
  it('holds the other times back while a run waits for the limit', async () => {
    const { id } = await add();
    const { p, look, ids, last } = program();
    await look();
    await p.box.take();
    await p.box.ended({ why: 'the usage limit was reached', kind: 'limit', until: p.now + 30 * HOUR });
    await look();
    expect(last()).toMatchObject({ how: 'again', why: 'the usage limit was reached' });
    p.now += 25 * HOUR;
    await look();
    expect(ids()).toEqual([`plan:${id}:${start + HOUR}`]);
    p.now += 6 * HOUR;
    await p.box.take();
    await p.box.ended();
    await look();
    // The day that was passed over comes late, once.
    expect(ids()).toEqual([`plan:${id}:${start + 25 * HOUR}`]);
  });
  it('takes the reset from the last known numbers where Claude did not name it', async () => {
    await add();
    const { p, look } = program();
    await look();
    await p.box.take();
    keepAllowance(f.root, { used: 100, resets: p.now + 40 * HOUR, five: { used: 100, resets: p.now + 2 * HOUR } }, p.now - 3 * HOUR);
    await p.box.ended({ why: 'the usage limit was reached', kind: 'limit' });
    expect(p.box.read().items[0].notBefore).toBe(p.now + 40 * HOUR + 60_000);
  });
  it('says that a run failed, and lets a waiting one go when its event is taken away', async () => {
    const { id } = await add();
    const { p, look, ids, last } = program();
    await look();
    for (let i = 0; i < 3; i++) { await p.box.take(); await p.box.ended({ why: 'it fell' }); p.now += 6 * 60_000; }
    await look();
    expect(last()).toMatchObject({ how: 'failed', why: 'it fell' });
    p.now += 24 * HOUR;
    await look();
    expect(ids()).toHaveLength(1);
    await changePlans(f.root, 'drop', { id }, p.now);
    await look();
    expect(ids()).toEqual([]);
  });
  it('nothing is written where nothing is planned', async () => {
    await planTurn(f.root, openBox(f.root), start);
    expect(existsSync(plansFile(f.root))).toBe(false);
  });
});
