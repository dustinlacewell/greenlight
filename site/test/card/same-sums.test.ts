/** The sums of the line give the same answers as the older Python, for some hundred inputs made with dice. */
import { describe, expect, it } from 'vitest';
import * as memory from '../../../core/rules/memory.ts';
import * as order from '../../../core/rules/order.ts';
import { NOTHING_HEARD, restAfter, somebody } from '../../../core/rules/resting.ts';
import { both, dice, python } from './both.ts';

const d = dice(7);
const WHO = ['light', 'sound', 'été'];
const WHAT = ['frame 12 of 40', 'frame 7 of 40', 'still', '  still 3.5-2 ', 'clip 12:30', 'Bild ٣'];
const row = () => ({ who: d.one(WHO), what: d.one(WHAT), held: d.one([0, 1, 2.5, 7, 20, 90, 400]), end: d.one(['done', 'done', 'failed', 'died']), broken: d.whole(9) === 0 });
const place = (i: number) => ({
  ticket: `t${i}`, who: d.one(WHO), came: 1000 - d.one([0, 1, 5, 30, 599, 600, 601, 900, 1200]), guess: d.one([3, 5, 30, 31, 45, 300]), behind: d.whole(4) === 0,
  gave: d.some(2, () => `t${d.whole(6)}`),
});

describe.skipIf(!both)('the same as the older Python', () => {
  it('who comes next', () => {
    const given = Array.from({ length: 600 }, () => ({
      log: d.some(20, row), who: d.one(WHO), what: d.one(WHAT), places: d.some(6, place), said: d.one([null, 3, 5, 30]), held: d.one([0, 9, 10, 15.1, 29, 30, 90, 91, 119, 120, 121, 1200]),
      after: d.one([0.2, 120, 121]), word: d.one([null, '', '5', ' 5 ', '1e1', 'nan', 'inf', '-3', '0', '600', '601', 'five', '.5', '5.', '+7', 8]),
    }));
    const mine = given.map((g) => [
      order.kind(g.who, g.what), order.guess(g.log, g.who, g.what), order.word(g.word) ?? null, order.trusted(g.log, g.who), order.broken(g.said ?? undefined, g.held),
      order.line(g.places, 1000).map((t) => t.ticket), order.shouldGive(g.held, g.who === 'light', g.places, g.said ?? undefined, g.after),
    ]);
    expect(mine).toEqual(python(`
from greenlight.core import order
def one(g):
    done = [(t['who'], t['what'], t['held']) for t in g['log'] if t['end'] == 'done']
    return [order.kind(g['who'], g['what']), order.guess(done, g['who'], g['what']), order.word(g['word']), order.trusted(g['log'], g['who']), order.broken(g['said'], g['held']),
            [t['ticket'] for t in order.line(g['places'], 1000)], order.should_give(g['held'], g['who'] == 'light', g['places'], g['said'], g['after'])]
out = [one(g) for g in given]`, given));
  });

  it('memory', () => {
    const given = Array.from({ length: 500 }, () => ({ n: Array.from({ length: 3 }, () => d.whole(16)), yes: d.whole(2) === 1 }));
    expect(given.map(({ n: [wants, had, others], yes }) => {
      let asked = 0;
      return [memory.mayHave(wants, had, others, 10, 14, () => { asked++; return yes; }), memory.needsTheReserve(wants, others, 10), asked];
    })).toEqual(python(`
from greenlight.core.memory import may_have, needs_the_reserve
out = []
for g in given:
    asked = []
    out.append([may_have(*g['n'], 10, 14, lambda: asked.append(1) or g['yes']), needs_the_reserve(g['n'][0], g['n'][1 + 1], 10), len(asked)])`, given));
  });

  it('rest, and who is there', () => {
    const rests = Array.from({ length: 200 }, () => [d.roll() * 5, d.one([0, 10, 25, 50, 80, 99])]);
    const days = Array.from({ length: 60 }, () => Array.from({ length: 20 }, (_, i) => ({
      now: i * 25, untouched: d.one([0, 599, 600, 700, 900, null]), loudness: d.one([0, 0, 0.0001, 0.2, null]), heat: d.one([50, 79, 80, 90, null]) })));
    const mine = days.map((day) => {
      let heard = NOTHING_HEARD;
      return day.map((s) => { const seen = somebody(heard, { untouched: s.untouched ?? NaN, loudness: s.loudness ?? NaN, heat: s.heat ?? NaN }, s.now); heard = seen.heard; return seen.there; });
    });
    const theirs = python<{ rests: number[]; days: boolean[][] }>(`
from greenlight.core.resting import Presence, rest_after
def cannot(value):
    if value is None: raise OSError
    return value
def day(rows):
    now = {}
    p = Presence(*(lambda name=name: cannot(now[name]) for name in ('untouched', 'loudness', 'heat')))
    return [now.update(r) or p.somebody(r['now']) for r in rows]
out = dict(rests=[rest_after(*r) for r in given['rests']], days=[day(rows) for rows in given['days']])`, { rests, days });
    expect(mine).toEqual(theirs.days);
    for (const [i, [worked, perCent]] of rests.entries()) expect(restAfter(worked, perCent)).toBeCloseTo(theirs.rests[i], 12);
  });
});
