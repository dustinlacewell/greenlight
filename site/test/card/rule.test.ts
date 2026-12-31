/** Who comes next, over all orders of tickets, and the same sums in the client in Python. */
import { expect, it } from 'vitest';
import { type Class, classOf, inOrder, PATIENCE, type Ticket } from '../../../core/rules/line.ts';
import { python } from './python.ts';
import { CLIENT } from './line.ts';

const NOW = 10_000, CLASSES: Class[] = ['quick', 'ordinary', 'behind'];
/** Just come, a little before, and long ago: on both sides of the patience. */
const KINDS = CLASSES.flatMap((kind) => [0, 1, PATIENCE - 1, PATIENCE, PATIENCE + 1].map((waited) => ({ class: kind, came: NOW - waited })));
const choices = <T>(of: T[], n: number): T[][] => (n ? choices(of, n - 1).flatMap((some) => of.map((one) => [...some, one])) : [[]]);
const orders = <T>(of: T[]): T[][] => (of.length ? of.flatMap((one, i) => orders(of.toSpliced(i, 1)).map((rest) => [one, ...rest])) : [[]]);
/** Every line of up to three. */
const LINES: Ticket[][] = [0, 1, 2, 3].flatMap((n) => choices(KINDS, n)).map((some) => some.map((t, i) => ({ ...t, key: `${t.class}-${i}` })));
/** The second: after the clock was set back. */
const NOWS = [NOW, NOW - 3600];
const PYTHONS = `sys.path.insert(0, ${JSON.stringify(CLIENT.PYTHONPATH)})\nsys.dont_write_bytecode = True\nfrom greenlight_card import class_of, in_order, must_give\n`;

it('the order in which the folder tells them does not matter', () => {
  for (const line of LINES) {
    const keys = inOrder(line, NOW).map((t) => t.key);
    for (const other of orders(line)) if (inOrder(other, NOW).some((t, i) => t.key !== keys[i])) throw new Error(JSON.stringify(other));
  }
});

it('quick before ordinary before behind, the first come first; who has waited long stands with the quick ones, but never one who gives way to all', () => {
  const comesBefore = (a: Ticket, b: Ticket): boolean => {
    if (a.class === b.class) return a.came <= b.came; // whoever is of age came earlier, too
    if (b.class === 'behind' || a.class === 'behind') return b.class === 'behind';
    const isOld = (t: Ticket) => NOW - t.came >= PATIENCE;
    return a.class === 'quick' ? !isOld(b) || a.came <= b.came : isOld(a) && a.came <= b.came;
  };
  for (const line of LINES) inOrder(line, NOW).forEach((t, i, all) => { if (i && !comesBefore(all[i - 1], t)) throw new Error(JSON.stringify(all)); });
});

it('an unending row of quick ones shuts no ordinary one out', () => {
  let now = 0, turns = 0, line: Ticket[] = [{ key: 'ordinary', class: 'ordinary', came: 0 }];
  for (; line.some((t) => t.key === 'ordinary'); now += 30) { // two come for each that goes
    line = [...line, ...[0, 1].map((i) => ({ key: `quick-${turns}-${i}`, class: 'quick' as Class, came: now }))];
    const [next] = inOrder(line, now);
    line = line.filter((t) => t !== next);
    if (++turns > 1000) throw new Error('it waits for ever');
  }
  expect(now).toBe(PATIENCE + 30);
});

it('the seconds that a maker says', () => {
  expect(['5', '30', '30.5', '600', '0', '-3', 'soon', '', undefined].map((said) => classOf(said))).toEqual(['quick', 'quick', ...Array.from({ length: 7 }, () => 'ordinary')]);
  expect(classOf('5', true)).toBe('behind');
});

it('the clock is set back: an ordinary one from before stands with the quick ones, or an unending row of ordinary ones would shut it out until the clock is there again', () => {
  const before: Ticket = { key: 'before', class: 'ordinary', came: NOW + 3600 }, after: Ticket = { key: 'after', class: 'ordinary', came: NOW };
  expect(inOrder([after, before], NOW)).toEqual([before, after]);
});

it('the client in Python counts in the same way', () => {
  const said = ['5', '30', '30.5', ' 7 ', '1e1', '1e-3', '0x10', '1_0', '\u0665', 'Infinity', '0', '-3', 'soon', '', null];
  const theirs = python<{ orders: string[][]; classes: string[] }>(`${PYTHONS}out = dict(orders=[[t[2] for t in in_order([(t['class'], t['came'], t['key']) for t in line], now)] for line in given['lines'] for now in given['nows']], classes=[class_of(s) for s in given['said']])`, { lines: LINES, nows: NOWS, said });
  expect(theirs.classes).toEqual(said.map((s) => classOf(s ?? undefined)));
  expect(theirs.orders).toEqual(LINES.flatMap((line) => NOWS.map((now) => inOrder(line, now).map((t) => t.key))));
});

it('who gives way does not get the turn thrown back at once', () => {
  // all holders (class, how long they had waited when they began), how long they hold, and one or two who wait
  const { gives, bad } = python<{ gives: Record<string, boolean>; bad: unknown[] }>(`${PYTHONS}
from itertools import combinations_with_replacement as some
NOW, ages, kinds = ${NOW}, [0, 1, 599, 600, 601], ['quick', 'ordinary', 'behind']
waits, bad = [(k, NOW - a, k + str(a)) for k in kinds for a in ages], []
for kind in kinds:
    for age in ages:
        for held in [0, 1, 119, 120, 5000]:
            for waiting in [(), *some(waits, 1), *some(waits, 2)]:
                if not must_give(held, kind, age, waiting, NOW): continue
                first, *rest = in_order([*waiting, (kind, NOW, 'z')], NOW)
                if first[2] == 'z' or must_give(0, first[0], NOW - first[1], rest, NOW): bad.append([kind, age, held, waiting])
one = lambda kind, held, *waiting, waited=0: must_give(held, kind, waited, [(k, NOW, k) for k in waiting], NOW)
out = dict(bad=bad, gives={
    'ordinary, nobody': one('ordinary', 5000), 'ordinary, a quick one': one('ordinary', 0, 'quick'), 'ordinary, another': one('ordinary', 119, 'ordinary'), 'ordinary, another, long': one('ordinary', 120, 'ordinary'),
    'ordinary after a long wait, a quick one': one('ordinary', 119, 'quick', waited=601), 'ordinary after a long wait, another, long': one('ordinary', 120, 'ordinary', waited=601),
    'ordinary, one behind': one('ordinary', 5000, 'behind'), 'behind, an ordinary one': one('behind', 0, 'ordinary'), 'behind, another, long': one('behind', 120, 'behind'), 'quick, an ordinary one': one('quick', 5000, 'ordinary')})`, {});
  expect(bad).toEqual([]);
  expect(gives).toEqual({ 'ordinary, nobody': false, 'ordinary, a quick one': true, 'ordinary, another': false, 'ordinary, another, long': true, 'ordinary after a long wait, a quick one': false, 'ordinary after a long wait, another, long': true, 'ordinary, one behind': false, 'behind, an ordinary one': true, 'behind, another, long': true, 'quick, an ordinary one': false });
});
