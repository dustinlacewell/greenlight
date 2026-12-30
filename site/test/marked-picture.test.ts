/** A picture they drew on: alone, with a mark, on a card of options and as an answer; what is written, and how it is read. */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { assemble } from '../server/model/assemble.ts';
import { readQuestions } from '../server/read/questions.ts';
import { takeAnswer } from '../server/write/answer.ts';
import { byDrawing, drawnLine } from '../../core/formats/answers.ts';
import { joinWords, marksWithDrawings } from '../shared/drawn.ts';
import { drift, nearer, partOf, pinched, turnOf } from '../shared/look.ts';
import { markedName } from '../shared/marked.ts';
import { splitSaid } from '../shared/said.ts';
import { fineness } from '../shared/strokes.ts';
import type { Entry } from '../shared/types.ts';
import { fixture } from './fixture.ts';

const f = fixture();
afterAll(f.remove);
const HOME = 'studio/output/opening/quay-gate';
const [ONE, TWO, TALL] = ['one', 'two', 'tall'].map((n) => `${HOME}/${n}.png`);
const make = (rel: string, size: string) => execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', `color=c=gray:size=${size}`, '-frames:v', '1', join(f.root, rel)]);
make(ONE, '640x268');
make(TWO, '640x268');
make(TALL, '640x1152');
const text = (rel: string) => readFileSync(join(f.root, rel), 'utf8');
const [notes0, sent0, verdicts0] = ['vision/notes.md', 'verdicts/sent.md', 'verdicts/opening.md'].map((p) => text(`studio/${p}`));
const lines = () => text('studio/vision/notes.md').split('\n').filter((l) => l.startsWith('- [ ] 20'));
const files = () => { const dir = join(f.root, 'studio/vision/marks/quay-gate'); return existsSync(dir) ? readdirSync(dir) : []; };
const ring = [[0.25, 0.5], [0.75, 0.5]];
const drawn = (id: string, file: string, more: object = {}) => ({ id: `drawn-${id}`, file, lines: [ring], words: '', ...more });
const reply = (id: string, more: object) => ({ id: `pic-${id}`, at: Date.now(), card: id, title: 'The quay gate', words: '', ...more });
const waits = (file: string) => assemble(f.root).waiting.some((w) => w.file === file);
const MARKED = String.raw`\{marked studio/vision/marks/quay-gate/[\d-]+-\w+\.png\}`;

beforeEach(() => {
  f.put('studio/vision/notes.md', notes0);
  f.put('studio/verdicts/opening.md', verdicts0);
  f.put('studio/verdicts/sent.md', `${sent0}${[ONE, TWO, TALL].map((p, i) => `- 2026-12-26 18:0${i} | \`${p}\` | ab${i}cfa | Look\n`).join('')}`);
});

describe('a picture marked by itself', () => {
  const note = (id: string, more: object = {}) => reply(id, { kind: 'note', thing: 'quay-gate', file: TALL, words: 'torn here', frame: { lines: [ring] }, ...more });
  it('is one note without a second, and its picture keeps its size with the line on the spot', async () => {
    const before = files().length;
    await takeAnswer(f.root, note('alone'));
    await takeAnswer(f.root, note('alone'));
    expect(files()).toHaveLength(before + 2);
    expect(lines()).toHaveLength(1);
    expect(lines()[0]).toMatch(new RegExp(String.raw`\| quay-gate \| torn here \[on ${'`'}${TALL}${'`'}\] ${MARKED}`));
    const png = /marked ([^}]+)\}/.exec(lines()[0])![1];
    expect(JSON.parse(text(png.replace('.png', '.json')))).toEqual({ file: TALL, words: 'torn here', strokes: [ring] });
    const size = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', join(f.root, png)]).toString().trim();
    expect(size).toBe('640,1152');
    const dot = execFileSync('ffmpeg', ['-v', 'error', '-i', join(f.root, png), '-vf', 'crop=1:1:320:576', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
    expect(dot.toString('hex')).toBe('ff3fd8');
  });
  it('is refused with a second, or with neither lines nor words', () => {
    for (const frame of [{ second: 1, lines: [ring] }, { lines: 'x' }]) expect(() => takeAnswer(f.root, note('bad', { frame }))).toThrow();
    expect(() => takeAnswer(f.root, note('bad', { words: '', frame: { lines: [] } }))).toThrow();
  });
});

describe('a drawing sent with its card', () => {
  const verdict = (id: string, more: object) => reply(id, { kind: 'verdict', file: ONE, place: 'opening', thing: 'quay-gate', drawn: [drawn(id, ONE)], ...more });
  it('and a mark: one verdict, one note with words and drawing, one entry in the talk', async () => {
    expect(waits(ONE)).toBe(true);
    await takeAnswer(f.root, verdict('mark', { grade: 'liked', words: 'too dark' }));
    expect(lines()).toHaveLength(1);
    expect(lines()[0]).toMatch(new RegExp(String.raw`liked: too dark \[on [^\]]+one\.png${'`'}\] ${MARKED}`));
    expect(text('studio/verdicts/opening.md')).toMatch(/one\.png[\s\S]*\*\*verdict:\*\* liked/);
    expect(text('studio/verdicts/opening.md')).not.toContain('too dark');
    expect(waits(ONE)).toBe(false);
    const talk = marksWithDrawings(assemble(f.root).entries).filter((e) => e.kind === 'patron' && e.body.includes('too dark'));
    expect(talk).toHaveLength(1);
    expect(talk[0]).toMatchObject({ grade: 'liked', body: 'too dark' });
  });
  it('and nothing else: that is an answer, and the card leaves', async () => {
    await takeAnswer(f.root, verdict('only', {}));
    expect(lines()[0]).toMatch(new RegExp(String.raw`with a drawing, picked nothing \[on [^\]]+\] ${MARKED}`));
    expect(waits(ONE)).toBe(false);
  });
  it('is refused on another picture than the card is on', () => {
    expect(() => takeAnswer(f.root, verdict('other', { drawn: [drawn('other', TWO)] }))).toThrow();
  });
  it('of options: each drawing is a note of its own that names its option', async () => {
    const before = files().length;
    await takeAnswer(f.root, reply('options', { kind: 'marks', shot: 'quay-gate', place: 'opening', marks: [{ n: 1, file: ONE, grade: 'loved' }], left: [2], words: 'the first',
      drawn: [drawn('oa', ONE, { n: 1, words: 'this edge' }), drawn('ob', TWO, { n: 2 })] }));
    const all = lines().join('\n');
    expect(all).toMatch(new RegExp(`Drawn on option 1: this edge .*${MARKED}`));
    expect(all).toMatch(new RegExp(`Drawn on option 2 .*${MARKED}`));
    expect(all).toContain('Judged 2 options: 1 loved, 2 not judged: the first');
    expect(files()).toHaveLength(before + 4);
  });
  it('on the picture of a question: answered, with neither of the two', async () => {
    f.put('studio/vision/questions.md', `# Questions\n\n## 2026-12-27 03:00 | q-move\n- **question:** What moves?\n- **first:** The camera\n- **second:** One net\n- **our pick:** 1\n- **about:** opening\n- **picture:** \`${TWO}\`\n`);
    await takeAnswer(f.root, reply('question', { kind: 'question', question: 'q-move', drawn: [drawn('q', TWO)] }));
    const [q] = readQuestions(text('studio/vision/questions.md')).items;
    expect(q.answered).toBeDefined();
    expect(q.answered!.choice).toBeUndefined();
    expect(lines().join('\n')).toMatch(/"What moves\?" with a drawing, picked nothing .*\{marked studio\/vision\/marks\/opening\/[\w-]+\.png\}/);
  });
});

describe('the words around a drawing', () => {
  it('are joined, and the line for a drawing alone is known again', () => {
    expect([joinWords('a', 'b'), joinWords('a!', 'b'), joinWords('', ' b '), joinWords('a', '')]).toEqual(['a. b', 'a! b', 'b', 'a']);
    for (const l of [drawnLine(''), drawnLine('x'), drawnLine('', 'What "now"?')]) expect(byDrawing(l)).toBe(true);
    expect(byDrawing('with a drawing')).toBe(false);
    expect(splitSaid(drawnLine('too dark')).said).toBe('too dark');
  });
  it('a mark of another picture is not taken for this drawing', () => {
    const e = (id: string, more: object) => ({ id, ts: 1000, kind: 'patron', body: '', links: [], ...more }) as unknown as Entry;
    const all = [e('m', { grade: 'liked', file: ONE }), e('n', { body: 'liked: x', file: TWO, note: { done: false, file: TWO, marked: 'x.png' } })];
    expect(marksWithDrawings(all)).toBe(all);
  });
  it('the files of a picture have no second in their name', () => {
    expect(markedName('quay-gate', '2026-12-27 03:10', undefined, 'abcdef')).not.toContain('-at-');
  });
});

describe('looking closer', () => {
  it('stays between the whole picture and eight times', () => {
    expect([nearer(1, 0.5), nearer(2, 2), nearer(6, 2), pinched(2, 100, 200), pinched(2, 0, 50)]).toEqual([1, 4, 8, 4, 2]);
    expect(turnOf(-100)).toBeGreaterThan(1);
    expect(turnOf(-100) * turnOf(100)).toBeCloseTo(1);
    expect(turnOf(-9000)).toBe(turnOf(-120));
  });
  it('keeps the spot under the finger', () => {
    const part = partOf(100, 400, 300);
    // Twice as large from the same corner, then scrolled by the drift: the spot is at 300 again.
    expect(100 + part * 800 - drift(100, 800, part, 300)).toBe(300);
  });
  it('a small ring has a finer line, a large one and a dot the usual', () => {
    expect(fineness([[0.5, 0.5], [0.51, 0.5]], 1)).toBe(0.25);
    expect([fineness([[0.1, 0.1], [0.6, 0.6]], 1), fineness([[0.5, 0.5]], 1)]).toEqual([1, 1]);
  });
});
