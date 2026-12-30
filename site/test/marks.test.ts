/** A card of options with a mark on each: what the page sends, what the server writes, and the old answers still read. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { assemble } from '../server/model/assemble.ts';
import { readAnswer, takeAnswer } from '../server/write/answer.ts';
import { addNote } from '../server/write/notes.ts';
import { giveVerdict } from '../server/write/verdict.ts';
import { judgedLine, marked, noneLine, pickedLine, refused, tookBackLine } from '../../core/formats/answers.ts';
import type { Media, Reply } from '../shared/types.ts';
import { answerOf, nextBare, tapped, worn, type Options } from '../src/deck/marks.ts';
import { outbox } from '../src/deck/outbox.ts';
import { fixture } from './fixture.ts';

const DIR = 'studio/output/opening/quay-gate';
const [A, B, C] = ['a', 'b', 'c'].map((x) => `${DIR}/${x}.mp4`);
/** An answer to the card names the files of all its options. */
const ON = ` [on \`${A}\`, \`${B}\`, \`${C}\`]`;
let f: ReturnType<typeof fixture>;
const made: ReturnType<typeof fixture>[] = [];
afterAll(() => made.forEach((x) => x.remove()));
beforeEach(() => {
  f = fixture();
  made.push(f);
  [A, B, C].forEach((path) => f.put(path, '01'));
  const sent = join(f.root, 'studio/verdicts/sent.md');
  writeFileSync(sent, `${readFileSync(sent, 'utf8')}\n${[A, B, C].map((p, i) => `- 2026-12-26 19:30 | \`${p}\` | 0b5cfa | Option ${i + 1}: door ${i + 1}\n`).join('')}`);
});

const text = (rel: string) => (existsSync(join(f.root, rel)) ? readFileSync(join(f.root, rel), 'utf8') : '');
const notes = () => text('studio/vision/notes.md').split('\n').filter((l) => l.startsWith('- [')).map((l) => l.split(' | ').slice(2).join(' | '));
const verdicts = () => text('studio/verdicts/opening.md');
const count = (file: string) => verdicts().split(`\`${file}\``).length - 1;
const waits = () => assemble(f.root).waiting.filter((w) => w.type === 'choice').length;
const card = (id: string, marks: [number, string, string][], left: number[], words = '') => ({
  id: `reply-${id}`, at: Date.now(), card: 'choice:quay-gate', title: 'The opening', words, kind: 'marks', shot: 'quay-gate', place: 'opening',
  marks: marks.map(([n, file, grade]) => ({ n, file, grade })), left,
});

describe('a card sent', () => {
  it('with some marked: a verdict on each of those, one note that names all, and the card is gone', async () => {
    expect(waits()).toBe(1);
    await takeAnswer(f.root, card('some', [[3, C, 'loved'], [1, A, 'liked']], [2], 'the third one'));
    expect(notes().at(-1)).toBe(`Judged 3 options: 1 liked, 2 not judged, 3 loved: the third one${ON}`);
    expect([count(A), count(B), count(C)]).toEqual([1, 0, 1]);
    // their words are in the note alone: each verdict is a grade with nothing said
    expect(verdicts()).not.toContain('the third one');
    expect(verdicts().match(/- \*\*words:\*\* "" \(/g)).toHaveLength(2);
    expect(verdicts()).toContain('## The opening: option 3');
    expect(waits()).toBe(0);
    const state = assemble(f.root);
    expect(state.choices[0]).toMatchObject({ marked: true, refused: false });
    expect(state.choices[0].options.map((o) => o.media.grade)).toEqual(['liked', undefined, 'loved']);
  });
  it('names each option, also where they are more than a note names by one', async () => {
    const D = `${DIR}/d.mp4`;
    f.put(D, '01');
    const sent = join(f.root, 'studio/verdicts/sent.md');
    writeFileSync(sent, `${readFileSync(sent, 'utf8')}- 2026-12-26 19:30 | \`${D}\` | 0b5cfa | Option 4: door 4\n`);
    await takeAnswer(f.root, card('four', [[1, A, 'liked']], [2, 3, 4]));
    expect(notes().at(-1)).toContain(` [on \`${A}\`, \`${B}\`, \`${C}\`, \`${D}\`]`);
  });
  it('with all refused reads like "none of these"; with one left alone it does not', async () => {
    await takeAnswer(f.root, card('all', [[1, A, 'refused'], [2, B, 'refused'], [3, C, 'refused']], []));
    expect(notes().at(-1)).toBe(`Judged 3 options: 1 refused, 2 refused, 3 refused${ON}`);
    expect(assemble(f.root).choices[0].refused).toBe(true);
    expect(refused([judgedLine([{ n: 1, grade: 'refused' }], [2], '')])).toBe(false);
    expect(refused([judgedLine([{ n: 1, grade: 'refused' }], [2], 'all refused')])).toBe(false);
  });
  it('with no mark and a word: the word alone, no verdict, and the card is gone', async () => {
    await takeAnswer(f.root, card('word', [], [1, 2, 3], 'too dark: all of it'));
    expect(notes()).toEqual(expect.arrayContaining([`About the 3 options: too dark: all of it${ON}`]));
    expect([count(A), count(B), count(C)]).toEqual([0, 0, 0]);
    expect(waits()).toBe(0);
  });
  it('twice, at once or late, is written once', async () => {
    const reply = card('twice', [[1, A, 'mixed'], [2, B, 'liked']], [3], 'once');
    await Promise.all([takeAnswer(f.root, reply), takeAnswer(f.root, reply)]);
    await takeAnswer(f.root, reply);
    expect([count(A), count(B)]).toEqual([1, 1]);
    expect(notes().filter((n) => n.startsWith('Judged '))).toHaveLength(1);
  });
  it('again after a try that failed half way: what was written is not written a second time', async () => {
    const reply = card('half', [[1, A, 'liked'], [2, B, 'loved']], [3]);
    await giveVerdict(f.root, { file: A, kind: 'opening', grade: 'liked', words: '', title: '', about: '' });
    await takeAnswer(f.root, reply);
    expect([count(A), count(B)]).toEqual([1, 1]);
    expect(text('studio/vision/notes.md')).not.toContain('Answered earlier');
  });
  it('a film judged otherwise since the tap keeps that grade, and theirs from the phone is a note', async () => {
    const tapped = Date.now() - 3 * 60_000;
    await giveVerdict(f.root, { file: A, kind: 'opening', grade: 'loved', words: 'at the desk', title: '', about: '' });
    await takeAnswer(f.root, { ...card('late', [[1, A, 'refused'], [2, B, 'liked']], [3]), at: tapped });
    expect([count(A), count(B)]).toEqual([1, 1]);
    expect(notes()).toContain(`Answered earlier on the phone: refused [on \`${A}\`]`);
    expect(notes().at(-1)).toBe(`Judged 3 options: 1 refused, 2 liked, 3 not judged${ON}`);
  });
  it('a card answered elsewhere since the tap changes nothing', async () => {
    const tapped = Date.now() - 3 * 60_000;
    await addNote(f.root, { id: 'quay-gate', words: noneLine(3, '') });
    await takeAnswer(f.root, { ...card('after', [[1, A, 'loved']], [2, 3]), at: tapped });
    expect(count(A)).toBe(0);
    expect(notes().at(-1)).toBe('Answered earlier on the phone: Judged 3 options: 1 loved, 2 not judged, 3 not judged');
  });
  it('the old "none" from a phone\'s outbox is still written', async () => {
    await takeAnswer(f.root, { id: 'reply-none', at: Date.now(), card: 'c', title: 't', words: 'no', kind: 'none', shot: 'quay-gate', of: 3 });
    expect(notes().at(-1)).toBe(`None of the 3: no${ON}`);
    expect(waits()).toBe(0);
  });
  it('is refused when it is not in its shape', () => {
    for (const bad of [card('x', [], [1, 2, 3]), card('x', [[1, A, 'great']], []), card('x', [[1, '../a.mp4', 'liked']], []),
      card('x', [[1, A, 'liked']], [1]), card('x', [], [], 'words'), { ...card('x', [[1, A, 'liked']], []), marks: 'no' }]) {
      expect(() => readAnswer(bad)).toThrow();
    }
  });
});

describe('the lines of the notes', () => {
  it('the old ones are still read, and a taking back takes the new one back', () => {
    for (const line of [pickedLine(2, 3, ''), 'Picked options 1 and 3 of 3: these', noneLine(3, 'dark')]) expect(marked([line])).toBe(false);
    expect(refused([noneLine(3, 'dark')])).toBe(true);
    const line = judgedLine([{ n: 1, grade: 'refused' }, { n: 2, grade: 'refused' }], [], 'no');
    expect([marked([line]), refused([line])]).toEqual([true, true]);
    expect([marked([line, tookBackLine(line)]), refused([line, tookBackLine(line)])]).toEqual([false, false]);
    expect(marked(['About the door: move it'])).toBe(false);
  });
});

const media = (path: string, grade?: Media['grade']): Media => ({ path, kind: 'video', mtime: 1, size: 1, grade });
const options: Options = [{ n: 1, note: '', media: media(A) }, { n: 2, note: '', media: media(B, 'mixed') }, { n: 3, note: '', media: media(C) }];

describe('the marks on the card', () => {
  it('a tap sets, a tap on the same takes it off, another replaces; a grade it had stays', () => {
    expect(tapped({}, 1, 'liked')).toEqual({ 1: 'liked' });
    expect(tapped({ 1: 'liked' }, 1, 'liked')).toEqual({});
    expect(tapped({ 1: 'liked' }, 1, 'loved')).toEqual({ 1: 'loved' });
    expect(worn(options, { 2: 'loved' })).toEqual([undefined, 'loved', undefined]);
    expect(worn(options, {})).toEqual([undefined, 'mixed', undefined]);
  });
  it('goes on to the next without a mark, going round, and stays when all have one', () => {
    expect(nextBare(['liked', 'liked', undefined], 0)).toBe(2);
    expect(nextBare([undefined, 'liked', 'loved'], 2)).toBe(0);
    expect(nextBare(['liked', 'liked', 'loved'], 2)).toBeUndefined();
  });
  it('sends the marked ones, and the others as left alone', () => {
    expect(answerOf(options, { 1: 'liked' })).toEqual({ marks: [{ n: 1, file: A, grade: 'liked' }, { n: 2, file: B, grade: 'mixed' }], left: [3] });
  });
  it('Undo before it has gone: nothing is sent', async () => {
    const got: Reply[] = [];
    let kept: string | null = null;
    const box = outbox({ get: () => kept, set: (v) => { kept = v; } }, async (r) => !!got.push(r));
    box.hold(readAnswer(card('undo', [[1, A, 'liked']], [2, 3])));
    expect(box.undo()).toMatchObject({ kind: 'marks' });
    await box.leave();
    expect(got).toEqual([]);
  });
});
