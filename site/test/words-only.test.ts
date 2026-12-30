/** Words with nothing picked are a full answer to every card, and are never written as a pick. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { assemble } from '../server/model/assemble.ts';
import { readQuestions } from '../server/read/questions.ts';
import { addNote } from '../server/write/notes.ts';
import { takeAnswer } from '../server/write/answer.ts';
import { inWords, wordsLine } from '../../core/formats/answers.ts';
import { splitSaid } from '../shared/said.ts';
import { PNG, fixture } from './fixture.ts';

const f = fixture();
afterAll(f.remove);
const text = (rel: string) => (existsSync(join(f.root, rel)) ? readFileSync(join(f.root, rel), 'utf8') : '');

const DOOR = 'studio/output/opening/quay-gate/door.mp4';
const reply = (id: string, rest: object) => ({ id: `words-${id}`, at: Date.now(), card: id, title: 'The quay gate', words: 'turn it round', ...rest });
const notes = () => text('studio/vision/notes.md');
const shots = () => JSON.parse(text('studio/vision/timeline.json')).sections[0].scenes[0].shots;
const waits = (type: string) => assemble(f.root).waiting.filter((w) => w.type === type);

describe('words alone, on each card', () => {
  it('on a film: a note on the file, no verdict, and the card leaves', async () => {
    expect(waits('showing').some((w) => w.file === DOOR)).toBe(true);
    const before = text('studio/verdicts/opening.md');
    await takeAnswer(f.root, reply('film', { kind: 'verdict', file: DOOR, place: 'opening', thing: 'quay-gate' }));
    expect(notes()).toContain(`| quay-gate | Answered in words, picked nothing: turn it round [on \`${DOOR}\`]`);
    expect(text('studio/verdicts/opening.md')).toBe(before);
    expect(waits('showing').some((w) => w.file === DOOR)).toBe(false);
  });
  it('on a picture, written anywhere on the site: the card leaves, until it is shown again', () => {
    const work = 'studio/output/opening/quay-gate/wide.png';
    const sent = text('studio/verdicts/sent.md');
    const showing = (hour: string) => f.put('studio/verdicts/sent.md', `${text('studio/verdicts/sent.md')}- 2026-12-26 ${hour} | \`${work}\` | 9b5cfa | Wide\n`);
    f.put(work, PNG);
    showing('18:00');
    expect(waits('showing').map((w) => w.file)).toContain(work);
    addNote(f.root, { id: 'quay-gate', words: 'good, thumbs up', file: work, named: true }, new Date(2026, 11, 26, 18, 5));
    expect(waits('showing').map((w) => w.file)).not.toContain(work);
    showing('19:00');
    expect(waits('showing').map((w) => w.file)).toContain(work);
    f.put('studio/verdicts/sent.md', sent);
  });
  it('on an idea: a note under the shot, no light, and the card leaves', async () => {
    expect(waits('concept').map((w) => w.thing)).toContain('second-door');
    await takeAnswer(f.root, reply('idea', { kind: 'green', shot: 'second-door', words: 'smaller doors' }));
    expect(notes()).toContain('| second-door | Answered in words, picked nothing: smaller doors');
    expect(shots()[1].green).toBeUndefined();
    expect(waits('concept').map((w) => w.thing)).not.toContain('second-door');
  });
  it('on a question: answered "in words", neither answer, and it leaves', async () => {
    f.ask('What do we move?', 'The camera', 'One net');
    const [open] = assemble(f.root).asks;
    await takeAnswer(f.root, reply('question', { kind: 'question', question: open.id, words: 'move both' }));
    expect(text('studio/vision/questions.md')).toMatch(/- \*\*answer:\*\* in words "move both" \(\d{4}-\d\d-\d\d \d\d:\d\d\)/);
    expect(readQuestions(text('studio/vision/questions.md')).items[0].answered).toBeDefined();
    expect(readQuestions(text('studio/vision/questions.md')).items[0].answered?.choice).toBeUndefined();
    expect(notes()).toContain('| opening | Answered "What do we move?" in words, picked nothing: move both');
    expect(assemble(f.root).asks).toEqual([]);
  });
  it('on a choice between options: one note on the shot, no mark on any option', async () => {
    const before = text('studio/verdicts/opening.md');
    await takeAnswer(f.root, reply('choice', { kind: 'marks', shot: 'quay-gate', place: 'opening', marks: [], left: [1, 2, 3], words: 'none has the edge' }));
    expect(notes()).toContain('| quay-gate | About the 3 options: none has the edge');
    expect(text('studio/verdicts/opening.md')).toBe(before);
    expect(shots()[0].pick).toBeUndefined();
  });
  it('refuses an answer with nothing picked and nothing said', () => {
    for (const bad of [{ kind: 'verdict', file: DOOR, place: 'opening', thing: 'quay-gate' }, { kind: 'green', shot: 'second-door' },
      { kind: 'question', question: 'q-1' }]) {
      expect(() => takeAnswer(f.root, reply('empty', { ...bad, words: '  ' }))).toThrow();
    }
  });
});

describe('the line of words alone', () => {
  it('is told from a pick, and only their words are gone on with', () => {
    expect(inWords(wordsLine('a'))).toBe(true);
    expect(inWords(wordsLine('a', 'Which "one": this?'))).toBe(true);
    expect(inWords('Answered "What do we move?": One net')).toBe(false);
    expect(splitSaid(wordsLine('turn: it', 'What?')).said).toBe('turn: it');
  });
});
