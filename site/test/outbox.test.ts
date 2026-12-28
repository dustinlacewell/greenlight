/** An answer is never lost: the phone's side, with a made-up storage and a made-up line to the server. */
import { describe, expect, it } from 'vitest';
import type { Reply } from '../shared/types.ts';
import { inTurn } from '../src/deck/cards.ts';
import { outbox } from '../src/deck/outbox.ts';

const reply = (id: string, words = ''): Reply =>
  ({ id, at: 1, card: `card-${id}`, title: id, words, kind: 'verdict', file: 'a.png', grade: 'liked', place: 'opening', thing: 'film' });

/** `kept`: what the phone's storage holds, over the closing of the page. `line`: whether the server can be reached. */
function phone() {
  const world = { kept: null as string | null, line: true, got: [] as Reply[] };
  const open = () => outbox({ get: () => world.kept, set: (v) => { world.kept = v; } }, async (r) => {
    if (!world.line) throw new Error('no connection');
    world.got.push(r);
    return true;
  });
  return { world, open };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('the answer', () => {
  it('is in the storage at the tap, before anything is sent', () => {
    const { world, open } = phone();
    open().hold(reply('one'));
    expect(JSON.parse(world.kept!).held.id).toBe('one');
    expect(world.got).toEqual([]);
  });
  it('closed at once after the tap: sent at the next opening', async () => {
    const { world, open } = phone();
    open().hold(reply('one'));
    const again = open();
    again.release();
    await again.flush();
    expect(world.got.map((r) => r.id)).toEqual(['one']);
    expect([again.queue(), again.held()]).toEqual([[], undefined]);
  });
  it('closed with no connection: kept until the server has it', async () => {
    const { world, open } = phone();
    world.line = false;
    const box = open();
    box.hold(reply('one'));
    await box.leave();
    expect([box.failed(), box.queue().length, box.cards().has('card-one')]).toEqual([true, 1, true]);
    world.line = true;
    const later = open();
    await later.flush();
    expect(world.got.map((r) => r.id)).toEqual(['one']);
    expect(JSON.parse(world.kept!).queue).toEqual([]);
  });
  it('two quickly: the first goes at the second tap, the second is held for its Undo, both arrive', async () => {
    const { world, open } = phone();
    const box = open();
    box.hold(reply('one'));
    box.hold(reply('two'));
    await settle();
    expect([world.got.map((r) => r.id), box.held()?.id]).toEqual([['one'], 'two']);
    box.release('two');
    await box.flush();
    await settle();
    expect(world.got.map((r) => r.id)).toEqual(['one', 'two']);
  });
  it('words go with it while it is held, and not after it has gone', async () => {
    const { world, open } = phone();
    const box = open();
    box.hold(reply('one'));
    box.say('one', 'one', 'slower');
    box.done('one', 'one', 'slower');
    box.release('one');
    await box.flush();
    expect(world.got.map((r) => [r.words, r.writing])).toEqual([['slower', undefined]]);
  });
  it('Undo drops the held answer and nothing is sent', async () => {
    const { world, open } = phone();
    const box = open();
    box.hold(reply('one'));
    expect(box.undo()?.id).toBe('one');
    await box.flush();
    expect([world.got, box.cards().size]).toEqual([[], 0]);
  });
  it('one that the server refuses does not hold up the next', async () => {
    let kept: string | null = null;
    const got: string[] = [];
    const box = outbox({ get: () => kept, set: (v) => { kept = v; } }, async (r) => (r.id === 'bad' ? false : !!got.push(r.id)));
    box.put(reply('bad'));
    box.put(reply('good'));
    await box.flush();
    await box.flush();
    expect([got, box.queue().map((r) => r.id)]).toEqual([['good'], ['bad']]);
  });
});

describe('the row of cards', () => {
  it('leaves out what is answered and puts what was passed at the end', () => {
    const cards = ['a', 'b', 'c', 'd'].map((key) => ({ key }));
    expect(inTurn(cards, new Set(['c']), ['b', 'a']).map((c) => c.key)).toEqual(['d', 'b', 'a']);
  });
});
