/** An answer from the phone, as the server writes it: once, and never over what was judged elsewhere since. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { assemble } from '../server/model/assemble.ts';
import { readQuestions } from '../server/read/questions.ts';
import { heights } from '../server/media/sound.ts';
import { takeAnswer } from '../server/write/answer.ts';
import { giveVerdict } from '../server/write/verdict.ts';
import { PNG, fixture } from './fixture.ts';

const f = fixture();
afterAll(f.remove);
const text = (rel: string) => (existsSync(join(f.root, rel)) ? readFileSync(join(f.root, rel), 'utf8') : '');

const DOOR = 'studio/output/opening/quay-gate/door.mp4';
const base = (id: string, at = Date.now()) => ({ id: `reply-${id}`, at, card: id, title: 'The quay gate', words: '' });
const verdict = (id: string, extra: object = {}) => ({ ...base(id), kind: 'verdict', file: DOOR, grade: 'liked', place: 'opening', thing: 'quay-gate', ...extra });
const entries = () => text('studio/verdicts/opening.md').split(`\`${DOOR}\``).length - 1;

describe('a verdict without words', () => {
  it('is written once, however often it comes, and nothing is shown as their words', async () => {
    const reply = verdict('one');
    const [a, b] = await Promise.all([takeAnswer(f.root, reply), takeAnswer(f.root, reply)]);
    await takeAnswer(f.root, reply);
    expect([a, b]).toEqual([{ done: 'reply-one' }, { done: 'reply-one' }]);
    expect(entries()).toBe(1);
    expect(text('studio/verdicts/opening.md')).toMatch(/- \*\*words:\*\* "" \(\d{4}-\d\d-\d\d \d\d:\d\d; typed in the site\)/);
    const state = assemble(f.root);
    expect(state.entries.find((e) => e.kind === 'patron' && e.file === DOOR)?.body).toBe('');
    expect(state.waiting.some((w) => w.file === DOOR)).toBe(false);
  });
  it('judged at the desk after the tap: the desk stands, the phone is kept as a note', async () => {
    const tapped = Date.now() - 3 * 60_000;
    await giveVerdict(f.root, { file: DOOR, kind: 'opening', grade: 'loved', words: 'at the desk', title: '', about: '' });
    const before = entries();
    await takeAnswer(f.root, { ...verdict('two', { grade: 'refused', words: 'on the phone' }), at: tapped });
    expect(entries()).toBe(before);
    expect(text('studio/vision/notes.md')).toContain('| quay-gate | Answered earlier on the phone: refused: on the phone [on `' + DOOR + '`]');
  });
});

describe('the other answers', () => {
  it('a pick is a pick and a note, once', async () => {
    const reply = { ...base('pick'), kind: 'pick', shot: 'quay-gate', file: DOOR, n: 2, of: 3 };
    await takeAnswer(f.root, reply);
    await takeAnswer(f.root, reply);
    expect(JSON.parse(text('studio/vision/timeline.json')).sections[0].scenes[0].shots[0].pick).toBe(DOOR);
    expect(text('studio/vision/notes.md').match(/Picked option 2 of 3/g)).toHaveLength(1);
  });
  it('a green light, and one given elsewhere meanwhile is not overwritten', async () => {
    const light = (id: string, value: string) => ({ ...base(id), kind: 'green', shot: 'second-door', value });
    const green = () => JSON.parse(text('studio/vision/timeline.json')).sections[0].scenes[0].shots[1].green;
    await takeAnswer(f.root, light('yes', 'yes'));
    expect(green()).toBe('yes');
    await takeAnswer(f.root, light('no', 'no'));
    expect(green()).toBe('yes');
    expect(text('studio/vision/notes.md')).toContain('| second-door | Answered earlier on the phone: No');
  });
  it('refuses what is not in its shape', async () => {
    for (const bad of [{}, verdict('x', { file: '../secret.png' }), verdict('x', { grade: 'great' }), { ...base('x'), kind: 'nothing' },
      { ...base('x'), kind: 'note', thing: 'a|b', words: 'y' }]) {
      expect(() => takeAnswer(f.root, bad)).toThrow();
    }
  });
});

describe('a question', () => {
  it('waits, is answered beside it with the time, and stands in the talk of its scene', async () => {
    f.put('studio/output/q.png', PNG);
    f.ask('What do we move?', 'The camera | Nets stay', 'One net', 'opening', 'studio/output/q.png');
    const [open] = assemble(f.root).asks;
    expect(open).toMatchObject({ question: 'What do we move?', ours: 1, about: 'opening', answers: [{ text: 'The camera', more: 'Nets stay' }, { text: 'One net' }] });
    expect(open.picture?.path).toBe('studio/output/q.png');
    const reply = { ...base('q'), kind: 'question', question: open.id, choice: 2 };
    await takeAnswer(f.root, reply);
    await takeAnswer(f.root, reply);
    expect(text('studio/vision/questions.md')).toMatch(/- \*\*answer:\*\* 2 · One net \(\d{4}-\d\d-\d\d \d\d:\d\d\)/);
    expect(readQuestions(text('studio/vision/questions.md')).items[0].answered?.choice).toBe(2);
    const state = assemble(f.root);
    expect(state.asks).toEqual([]);
    expect(state.entries.filter((e) => e.links.includes('opening') && e.body === 'Answered "What do we move?": One net')).toHaveLength(1);
  });
});

describe('sounds', () => {
  it('wait beside a film of the same thing', () => {
    f.put('studio/output/opening/quay-gate/door.wav', 'x');
    f.put('studio/verdicts/opening.md', '# Verdicts\n\n');
    f.put('studio/vision/notes.md', '# Notes\n\n');
    f.put('studio/verdicts/sent.md', `# Shown\n\n- 2026-12-26 17:00 | \`${DOOR}\` | 1 | A move\n`
      + '- 2026-12-26 16:00 | `studio/output/opening/quay-gate/door.wav` | 2 | A sound\n');
    expect(assemble(f.root).waiting.filter((w) => w.type === 'showing').map((w) => w.file?.slice(-3))).toEqual(['mp4', 'wav']);
  });
  it('have their wave, the loudest part as one', () => {
    const pcm = Buffer.alloc(8);
    [0, 0, 1000, -1000].forEach((v, i) => pcm.writeInt16LE(v, i * 2));
    expect(heights(pcm, 2)).toEqual([0, 1]);
  });
});
