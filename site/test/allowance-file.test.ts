/** The allowance on the disk, what the director is told of it, and when. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { allowance } from '../server/allowance/allowance.ts';
import { keepAllowance, keptAllowance, type KeptAllowance } from '../server/allowance/file.ts';
import { keepAsking } from '../server/allowance/watch.ts';
import { runsOut, runsOutWords, timeOf, tokensLine } from '../server/allowance/words.ts';
import { isDue, keepTheFive } from '../server/director/five.ts';
import { hourWords } from '../server/director/hour.ts';
import { fixture } from './fixture.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** a Friday, by the clock of whoever runs this */
const now = new Date(2027, 2, 5, 18, 0).getTime();
const week = { used: 41, resets: new Date(2027, 2, 8, 9, 0).getTime() };
/** 200 of the 300 minutes are gone */
const five = { used: 80, resets: now + 100 * MINUTE };
const known: KeptAllowance = { at: now, week, five };
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

let f: ReturnType<typeof fixture>;
beforeEach(() => { f = fixture(); });
afterEach(() => f.remove());
const path = () => join(f.root, 'cache/greenlight/allowance.json');

describe('the file', () => {
  it('is written with each new answer, whole, and with no answer it stays', async () => {
    let answer: (() => Promise<typeof week & { five?: typeof five }>) = async () => ({ ...week, five });
    let clock = now;
    const told = allowance(() => answer(), () => clock, (a) => keepAllowance(f.root, a, clock));
    await told();
    expect(JSON.parse(readFileSync(path(), 'utf8'))).toEqual(known);
    clock += 10 * MINUTE;
    answer = async () => { throw new Error('away'); };
    await told();
    expect(JSON.parse(readFileSync(path(), 'utf8')).at).toBe(now);
    clock += 10 * MINUTE;
    answer = async () => week;
    await told();
    expect(JSON.parse(readFileSync(path(), 'utf8'))).toEqual({ at: clock, week });
  });
  it('is not believed when it is old, over or broken', () => {
    expect(keptAllowance(f.root, now)).toBeUndefined();
    keepAllowance(f.root, { ...week, five }, now);
    expect([keptAllowance(f.root, now + 20 * MINUTE), keptAllowance(f.root, now + 21 * MINUTE)]).toEqual([known, undefined]);
    keepAllowance(f.root, { ...week, five: { ...five, resets: now - 1 } }, now);
    expect(keptAllowance(f.root, now)).toEqual({ at: now, week });
    for (const odd of ['{"at":', 'null', `{"at":${now}}`]) { writeFileSync(path(), odd); expect(keptAllowance(f.root, now)).toBeUndefined(); }
  });
});

describe('the site', () => {
  it('asks while somebody works, and only then', async () => {
    let works = false;
    const ask = vi.fn(async () => undefined);
    const end = keepAsking({ works: () => works, ask, look: 5, every: 77 });
    await pause(40);
    expect(ask).not.toHaveBeenCalled();
    works = true;
    await vi.waitFor(() => expect(ask).toHaveBeenCalledWith(77));
    end();
  });
});

describe('the words', () => {
  it('say both numbers, and when all will be used', () => {
    expect(tokensLine(known)).toBe('[The site: the tokens of the plan. The week: 41 % used, an even pace would be at 63 %, resets Monday 8 March, 09:00. The five hours that run now: 80 % used, an even pace would be at 67 %, resets 19:40, full at about 18:50, before the reset.]');
    expect(tokensLine({ at: now, week })).not.toContain('five');
    expect(tokensLine({ ...known, five: { ...five, used: 30 } })).not.toContain('full');
    expect(timeOf(new Date(2027, 2, 6, 7, 5).getTime(), now)).toBe('Saturday 6 March, 07:05');
  });
  it('stand in the words of the hour', () => {
    expect(hourWords('hour.md', 'Look.', tokensLine(known))).toMatch(/not shown\.\]\n\n\[The site: the tokens of the plan\.[^\n]*\]\n\n<page path="hour.md">/);
    expect(hourWords('hour.md', 'Look.')).not.toContain('tokens');
  });
  it('tell the director what to do when it runs out', () =>
    expect(runsOutWords(five, now, '[quiet]')).toMatch(/^\[The site: 80 % of the tokens of these five hours is used, full at about 18:50, before the reset\. They are reset at 19:40: begin no new maker until then\./));
});

describe('the warning', () => {
  it('is due at 80 % and more, when it will be full before the reset, once for these five hours', () => {
    expect([runsOut(known), runsOut({ ...known, five: { ...five, used: 79 } }), runsOut({ ...known, five: { used: 85, resets: now + 10 * MINUTE } }), runsOut({ at: now, week })]).toEqual([true, false, false, false]);
    expect([isDue(known, undefined), isDue(known, five.resets + 900), isDue(known, five.resets - 5 * HOUR)]).toEqual([true, false, true]);
  });
  it('is not said again after a new start', async () => {
    const said: string[] = [];
    let clock = now;
    keepAllowance(f.root, { ...week, five }, now);
    const start = () => keepTheFive({ root: f.root, tell: (w) => said.push(w), look: 5, now: () => clock });
    const end = start();
    await vi.waitFor(() => expect(said).toHaveLength(1));
    end();
    const again = start();
    await pause(40);
    expect([said.length, existsSync(join(f.root, 'cache/greenlight/director/five.json'))]).toEqual([1, true]);
    clock += 5 * HOUR;
    keepAllowance(f.root, { ...week, five: { ...five, resets: five.resets + 5 * HOUR + 700 } }, clock);
    await vi.waitFor(() => expect(said).toHaveLength(2));
    again();
  });
});
