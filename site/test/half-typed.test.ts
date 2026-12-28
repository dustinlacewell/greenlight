/**
 * Round 18, nothing they say is lost: one test for each way a sentence went off half written, and the word gone on with
 * in its own line.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { splitSaid } from '../shared/said.ts';
import type { Reply } from '../shared/types.ts';
import { assemble } from '../server/model/assemble.ts';
import { readNotes } from '../server/read/notes.ts';
import { takeAnswer } from '../server/write/answer.ts';
import { finishNote, finishVerdict } from '../server/write/finish.ts';
import { unsent } from '../src/deck/kept.ts';
import { QUIET, mayRenew, scriptOf } from '../src/renew.ts';
import { lastWord, tail } from '../src/deck/last.ts';
import { outbox } from '../src/deck/outbox.ts';
import { fixture } from './fixture.ts';

/** A phone with a storage that outlives the page, and a line to the server that keeps what came. */
function phone() {
  const world = { kept: null as string | null, got: [] as Reply[] };
  const open = () => outbox({ get: () => world.kept, set: (v) => { world.kept = v; } }, async (r) => { world.got.push(r); return true; });
  return { world, open };
}
const tapped: Reply = { id: 'reply-one', at: 1, card: 'idea:x', title: 'X', words: '', kind: 'green', shot: 'x', value: 'yes' };
const came = (got: Reply[]) => got.map((r) => [r.kind, r.words, !!r.writing]);
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('a sentence half typed under an answer', () => {
  it('the phone goes to another app: what stands goes marked, the rest follows into the same word', async () => {
    const { world, open } = phone();
    const box = open();
    box.hold(tapped);
    box.say('reply-one', 'X', 'like the first one where');
    await box.leave();
    box.say('reply-one', 'X', 'like the first one where the wall ends');
    box.done('reply-one', 'X', 'like the first one where the wall ends');
    await box.flush();
    expect(came(world.got)).toEqual([['green', 'like the first one where', true], ['finish', 'like the first one where the wall ends', false]]);
    expect(world.got[1]).toMatchObject({ of: 'reply-one' });
  });
  it('gone to another app and back, "Done" with nothing added: the mark comes off', async () => {
    const { world, open } = phone();
    const box = open();
    box.hold(tapped);
    box.say('reply-one', 'X', 'all of it');
    await box.leave();
    box.done('reply-one', 'X', 'all of it');
    await box.flush();
    expect(came(world.got)).toEqual([['green', 'all of it', true], ['finish', 'all of it', false]]);
  });
  it('another tab is tapped: it goes marked as still being written', async () => {
    const { world, open } = phone();
    const box = open();
    box.hold(tapped);
    box.say('reply-one', 'X', 'half where');
    box.rest();
    box.release('reply-one');
    await box.flush();
    expect(came(world.got)).toEqual([['green', 'half where', true]]);
  });
  it('the page is killed: what was typed after it left still follows at the next opening', async () => {
    const { world, open } = phone();
    const box = open();
    box.hold(tapped);
    box.say('reply-one', 'X', 'first');
    await box.leave();
    box.say('reply-one', 'X', 'first and the rest');
    const again = open();
    again.release();
    await again.flush();
    await settle();
    expect(came(world.got)).toEqual([['green', 'first', true], ['finish', 'first and the rest', true]]);
  });
  it('Undo drops the words with the answer', async () => {
    const { world, open } = phone();
    const box = open();
    box.hold(tapped);
    box.say('reply-one', 'X', 'no');
    box.undo();
    await box.leave();
    expect(world.got).toEqual([]);
  });
});

describe('words that come while a send is on its way', () => {
  it('stay in the field', () => {
    expect(unsent('sent part', 'sent part')).toBe('');
    expect(unsent('sent part and what came', 'sent part')).toBe('and what came');
    expect(unsent('something else', 'sent part')).toBe('something else');
  });
});

describe('which words are theirs', () => {
  it.each([
    ['None of the 3: none has it where', 'None of the 3: ', 'none has it where'],
    ['None of the 3', 'None of the 3', ''],
    ['Judged 3 options: 1 liked, 2 not judged, 3 loved: the oar: yes', 'Judged 3 options: 1 liked, 2 not judged, 3 loved: ', 'the oar: yes'],
    ['About the 2 options: more', 'About the 2 options: ', 'more'],
    ['Make it: do it', 'Make it: ', 'do it'],
    ['Answered "Which?": The left: because', 'Answered "Which?": The left: ', 'because'],
    ['Answered earlier on the phone: liked: fine', 'Answered earlier on the phone: liked: ', 'fine'],
    ['Nobody: a plain note', '', 'Nobody: a plain note'],
  ])('%s', (line, head, said) => expect(splitSaid(line)).toEqual({ head, said }));
});

const AT = new Date(2026, 11, 26, 22, 7);
const PAGE = [
  '# Notes',
  '- [x] 2026-12-26 22:01 | law-of-the-dune | None of the 3: none has it where -> Your sentence stops.',
  '- [ ] 2026-12-26 22:01 | quay-gate | @4.0s none has it where [on `a/b.mp4`]',
  '- [x] 2026-12-26 22:02 | rope | another -> done',
  '',
].join('\n');
const ref = { page: 'notes', when: '2026-12-26 22:01', key: 'law-of-the-dune', said: 'none has it where' };

describe('a word gone on with', () => {
  it('stands in its own line with its hour, open again, the answer behind it; no other line is touched', () => {
    const next = finishNote(PAGE, ref, { said: 'none has it where the wall ends', at: AT })!.split('\n');
    expect(next[1]).toBe('- [ ] 2026-12-26 22:01 | law-of-the-dune | None of the 3: none has it where the wall ends {finished 22:07} {answered before: Your sentence stops.}');
    expect([next[0], ...next.slice(2)]).toEqual([PAGE.split('\n')[0], ...PAGE.split('\n').slice(2)]);
    const [read] = readNotes(next[1]).items;
    expect(read).toMatchObject({ words: 'None of the 3: none has it where the wall ends', finished: '22:07', done: false, answer: undefined });
  });
  it('answered again, and gone on with again: both answers stay', () => {
    const once = finishNote(PAGE, ref, { said: 'more', at: AT })!.replace('{answered before: Your sentence stops.}', '$& -> Now we see.').replace('- [ ] 2026-12-26 22:01 | law', '- [x] 2026-12-26 22:01 | law');
    expect(readNotes(once).items[0]).toMatchObject({ words: 'None of the 3: more', done: true, answer: 'Now we see.' });
    const twice = finishNote(once, { ...ref, said: 'more' }, { said: 'more still', at: AT })!.split('\n')[1];
    expect(twice).toBe('- [ ] 2026-12-26 22:01 | law-of-the-dune | None of the 3: more still {finished 22:07} {answered before: Your sentence stops.; then Now we see.}');
  });
  it('keeps the second and the film of a note', () => {
    const next = finishNote(PAGE, { ...ref, key: 'quay-gate' }, { said: 'whole', at: AT })!.split('\n')[2];
    expect(next).toBe('- [ ] 2026-12-26 22:01 | quay-gate | @4.0s whole [on `a/b.mp4`] {finished 22:07}');
    expect(readNotes(next).items[0]).toMatchObject({ second: 4, file: 'a/b.mp4', words: 'whole' });
  });
  it('that is not where it was changes nothing', () => expect(finishNote(PAGE, { ...ref, said: 'none has it' }, { said: 'x', at: AT })).toBeUndefined());
  it('on a verdict page, in its own entry', () => {
    const page = '# V\n\n## One\n- **the work:** `a.png`\n- **words:** "half where" (2026-12-26 18:00; typed in the site)\n- **verdict:** liked\n- **what came of it:** done (2026-12-26 19:00)\n\n';
    const next = finishVerdict(page, { page: 'opening', when: '2026-12-26 18:00', key: 'a.png', said: 'half where' }, { said: 'half where it "ends"', at: AT })!;
    expect(next).toBe(page.replace('"half where" (2026-12-26 18:00; typed in the site)', `"half where it 'ends'" (2026-12-26 18:00; typed in the site; finished 22:07)`));
    // Words a director wrote down are not theirs to type over.
    expect(finishVerdict(page.replace('typed in the site', 'said to the director'), { page: 'opening', when: '2026-12-26 18:00', key: 'a.png', said: 'half where' }, { said: 'x', at: AT })).toBeUndefined();
  });
});

describe('on the server', () => {
  const f = fixture();
  afterAll(f.remove);
  const text = (rel: string) => readFileSync(join(f.root, rel), 'utf8');
  const DOOR = 'studio/output/opening/quay-gate/door.mp4';
  const base = (id: string) => ({ id: `reply-${id}`, at: Date.now(), card: id, title: 'T', words: '' });
  const theirs = () => assemble(f.root).entries.filter((e) => e.again);

  it('a note that went half is finished in its line, once however often it comes', async () => {
    await takeAnswer(f.root, { ...base('n'), kind: 'note', thing: 'quay-gate', words: 'the dune where', writing: true });
    expect(text('studio/vision/notes.md')).toContain('| quay-gate | the dune where {still writing}\n');
    expect(theirs().at(0)?.again?.writing).toBe(true);
    const more = { ...base('m'), kind: 'finish', of: 'reply-n', words: 'the dune where it ends' };
    await takeAnswer(f.root, more);
    await takeAnswer(f.root, more);
    expect(text('studio/vision/notes.md').match(/the dune where/g)).toHaveLength(1);
    expect(text('studio/vision/notes.md')).toMatch(/\| quay-gate \| the dune where it ends \{finished \d\d:\d\d\}\n/);
    const word = lastWord(assemble(f.root).entries)!;
    expect(word.again).toMatchObject({ page: 'notes', key: 'quay-gate', said: 'the dune where it ends' });
    expect(word.note?.finished).toMatch(/^\d\d:\d\d$/);
  });
  it('the words of a verdict are finished on its page, and the score follows', async () => {
    f.put('studio/verdicts/sent.md', '# Shown\n\n');
    await takeAnswer(f.root, { ...base('v'), kind: 'verdict', file: DOOR, grade: 'liked', place: 'opening', thing: 'quay-gate', words: 'the light where', writing: true });
    const word = theirs().find((e) => e.file === DOOR)!;
    expect(word.again).toMatchObject({ page: 'opening', said: 'the light where', writing: true });
    await takeAnswer(f.root, { ...base('w'), kind: 'finish', ref: word.again, words: 'the light where it falls' });
    expect(text('studio/verdicts/opening.md')).toMatch(/"the light where it falls" \([^)]*typed in the site; finished \d\d:\d\d\)/);
    expect(text('studio/verdicts/opening.md')).not.toContain('still writing');
  });
  it('a word whose line is gone becomes a line of its own', async () => {
    await takeAnswer(f.root, { ...base('g'), kind: 'finish', ref: { page: 'notes', when: '2020-01-01 00:00', key: 'quay-gate', said: 'gone' }, words: 'gone and more' });
    expect(text('studio/vision/notes.md')).toContain('| quay-gate | gone and more\n');
  });
  it('a finish that comes before its answer waits for it', async () => {
    await expect(takeAnswer(f.root, { ...base('e'), kind: 'finish', of: 'reply-not-yet', words: 'x' })).rejects.toThrow('not here yet');
  });
  it('the line is still read by the crew: open again, date, thing, words', () => {
    expect(text('studio/vision/notes.md').split('\n').some((l) => l.startsWith('- [ ]') && l.includes('the dune where it ends'))).toBe(true);
  });
});

describe('a page that is old', () => {
  const still = { playing: false, typing: false, holding: false, sending: false, away: false, quiet: 0 };
  it('renews itself when they are away or have touched nothing for a minute', () => {
    expect([mayRenew(still), mayRenew({ ...still, away: true }), mayRenew({ ...still, quiet: QUIET })]).toEqual([false, true, true]);
  });
  it.each(['playing', 'typing', 'holding', 'sending'] as const)('never while %s', (what) => {
    expect(mayRenew({ ...still, away: true, quiet: QUIET, [what]: true })).toBe(false);
  });
  it('knows a newer build by the script the server now hands out', () => {
    expect(scriptOf('<script type="module" crossorigin src="/assets/index-Ab_1.js"></script>')).toBe('/assets/index-Ab_1.js');
    expect(scriptOf('<html>a login page</html>')).toBeUndefined();
  });
});

describe('a long word on its card', () => {
  it('shows its end, from a whole word: that is where they go on', () => {
    expect(tail('short', 20)).toBe('short');
    expect(tail('not one of them stands as still as it did in the first one where', 20)).toBe('… the first one where');
  });
});
