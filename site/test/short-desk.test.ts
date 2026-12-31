/** The desk of the short lines, with a stand-in for the model: once each, one call at a time, never past a limit. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nothingKept, type Kept, type Text } from '../server/model/short.ts';
import { BATCH, deskOf, type Parts } from '../server/short/desk.ts';
import type { ShortModel } from '../shared/short.ts';

const text = (n: number): Text => ({ kind: 'notice', text: `message number ${n}` });
/** answers every text of a call with a line that says which it was */
const echo = async (_model: string, _system: string, words: string) =>
  JSON.stringify({ lines: (JSON.parse(words).texts as { n: number; text: string }[]).map((t) => ({ n: t.n, line: `about ${t.text}` })) });

function desk(change: Partial<Parts> & { chosen?: ShortModel } = {}) {
  let kept: Kept = nothingKept();
  let time = Date.parse('2027-03-02T12:00:00');
  const later: (() => void)[] = [];
  const ask = vi.fn(change.ask ?? echo);
  const world = { model: (change.chosen ?? 'haiku') as ShortModel, rests: undefined as 'pace' | undefined };
  const made = deskOf({ model: () => world.model, rests: async () => world.rests, read: () => kept, write: (k) => { kept = k; }, now: () => time, later: (run) => { later.push(run); }, most: change.most, ask });
  /** all that was put off runs, and what follows from it */
  const run = async () => { while (later.length) { later.shift()!(); await new Promise((r) => setImmediate(r)); } };
  return { ...made, ask, run, world, later, kept: () => kept, pass: (ms: number) => { time += ms; } };
}

describe('the desk of the short lines', () => {
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });

  it('answers at once with nothing, asks behind, and writes each line once', async () => {
    const d = desk();
    expect(d.lines([text(1), text(2), text(1)])).toEqual({ lines: [undefined, undefined, undefined], wait: true });
    expect(d.ask).not.toHaveBeenCalled();
    await d.run();
    expect(d.ask).toHaveBeenCalledTimes(1);
    expect(d.lines([text(1), text(2)])).toEqual({ lines: ['about message number 1', 'about message number 2'], wait: false });
    await d.run();
    expect(d.ask).toHaveBeenCalledTimes(1);
  });

  it('asks one call at a time, in batches', async () => {
    let open = 0, most = 0;
    const d = desk({ ask: async (...a) => { most = Math.max(most, ++open); await new Promise((r) => setImmediate(r)); open--; return echo(...a); } });
    d.lines(Array.from({ length: BATCH * 2 + 1 }, (_, i) => text(i)));
    for (let i = 0; i < 20; i++) { d.lines([text(100)]); await d.run(); await new Promise((r) => setImmediate(r)); }
    expect(most).toBe(1);
    expect(d.ask.mock.calls.map((c) => JSON.parse(c[2]).texts.length)).toEqual([BATCH, BATCH, 2]);
  });

  it('stops at the calls of a day, and goes on the next', async () => {
    const d = desk({ most: 1 });
    d.lines([text(1)]); await d.run();
    expect(d.lines([text(2)])).toEqual({ lines: [undefined], wait: false });
    await d.run();
    expect([d.ask.mock.calls.length, d.state().rest]).toEqual([1, 'day']);
    d.pass(24 * 3600_000);
    d.lines([text(2)]); await d.run();
    expect(d.ask).toHaveBeenCalledTimes(2);
  });

  it('asks nothing when it is off or the tokens are over the pace', async () => {
    const off = desk({ chosen: 'off' });
    expect(off.lines([text(1)])).toEqual({ lines: [undefined], wait: false });
    await off.run();
    const hot = desk();
    hot.world.rests = 'pace';
    hot.lines([text(1)]); await hot.run();
    expect([off.ask.mock.calls.length, hot.ask.mock.calls.length, hot.state().rest, hot.kept().calls]).toEqual([0, 0, 'pace', 0]);
  });

  it('leaves the words cut where a call fails, and tries again only much later', async () => {
    const d = desk({ ask: async () => { throw new Error('no login'); } });
    d.lines([text(1)]); await d.run();
    expect(d.lines([text(1)])).toEqual({ lines: [undefined], wait: false });
    d.pass(11 * 60_000);
    expect(d.lines([text(1)]).wait).toBe(true);
    await d.run();
    expect(d.ask).toHaveBeenCalledTimes(2);
  });

  it('asks only once about a line that fails its check', async () => {
    const d = desk({ ask: async () => '{"lines":[]}' });
    d.lines([text(1)]); await d.run();
    expect(d.lines([text(1)])).toEqual({ lines: [undefined], wait: false });
    await d.run();
    expect(d.ask).toHaveBeenCalledTimes(1);
  });

  it('writes anew with another model', async () => {
    const d = desk();
    d.lines([text(1)]); await d.run();
    d.world.model = 'sonnet';
    expect(d.lines([text(1)]).lines).toEqual([undefined]);
    await d.run();
    expect(d.ask.mock.calls.map((c) => c[0])).toEqual(['haiku', 'sonnet']);
  });
});
