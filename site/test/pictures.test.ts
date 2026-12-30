/** Pictures that go with a remark: what is taken of a clipboard, how they are laid and named, and that everybody still reads the line. */
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Reply } from '../shared/types.ts';
import { MOST_PICTURES } from '../shared/pictures.ts';
import { onFiles, pictureMarks, takeOnFiles, takePictureMarks } from '../../core/formats/marks.ts';
import { namedFiles } from '../shared/on-files.ts';
import { readNotes } from '../server/read/notes.ts';
import { readVerdictPage } from '../server/read/verdicts.ts';
import { assemble } from '../server/model/assemble.ts';
import { takeAnswer } from '../server/write/answer.ts';
import { addNote, noteLine } from '../server/write/notes.ts';
import { once } from '../server/store/once.ts';
import { arriving, layPictures, pictureIds, takePicture } from '../server/write/pictures.ts';
import { outbox } from '../src/deck/outbox.ts';
import { isPicture, namesAt, refusalOf, roomFor, smaller, takenFrom } from '../src/pictures/rules.ts';
import { sayingOn } from '../src/things/saying-on.ts';
import { living } from '../src/tries.ts';
import { fixture, PNG } from './fixture.ts';

const f = fixture();
afterAll(f.remove);
const DOOR = 'studio/output/opening/quay-gate/door.png';
const text = (rel: string) => readFileSync(join(f.root, rel), 'utf8');
const notes = () => text('studio/vision/notes.md');
const marks = (thing = 'quay-gate') => { const d = join(f.root, 'studio/vision/marks', thing); return existsSync(d) ? readdirSync(d).sort() : []; };
let n = 0;
const arrive = () => { const id = `pic-${++n}-abcd${String(n).padStart(4, '0')}`; takePicture(f.root, { id, data: PNG.toString('base64') }); return id; };
const reply = (id: string, more: object) => ({ id: `answer-${id}`, at: Date.now(), card: 'x', title: 'x', words: '', kind: 'note', thing: 'quay-gate', ...more });

describe('a clipboard', () => {
  const pic = { type: 'image/png', name: 'image.png' };
  it('gives its picture, or its words where it holds both', () => {
    expect(takenFrom({ text: '', files: [pic] })).toBe('pictures');
    expect(takenFrom({ text: 'two words', files: [] })).toBe('words');
    expect(takenFrom({ text: 'A sentence out of Word.', files: [pic] })).toBe('words');
  });
  it('whose text only names the picture gives the picture', () => {
    for (const t of ['image.png', 'C:\\pictures\\image.png', 'https://a.example/b/door.jpg']) expect(takenFrom({ text: t, files: [pic] })).toBe('pictures');
    expect(takenFrom({ text: 'https://a.example is good', files: [pic] })).toBe('words');
  });
  it('refuses what is no picture, and makes a large one smaller', () => {
    expect(refusalOf({ type: 'application/pdf', name: 'a.pdf', size: 9 })).toMatch(/Only a picture/);
    expect(refusalOf({ type: 'image/svg+xml', size: 9 })).toBeTruthy();
    expect(refusalOf({ type: 'image/jpeg', size: 9 })).toBeUndefined();
    expect(['video/mp4', 'image/svg+xml', ''].map((type) => isPicture({ type, name: 'quay.x' }))).toEqual([false, false, false]);
    expect(isPicture({ type: '', name: 'quay.HEIC' })).toBe(true);
    expect(namesAt('Look at', 7, ['low tide.mp4', 'b.wav'])).toBe(' `low tide.mp4` `b.wav` ');
    expect(namesAt('', 0, ['b.wav'])).toBe('`b.wav` ');
    expect(smaller(6000, 4000)).toEqual({ width: 2400, height: 1600 });
    expect(smaller(300, 200)).toEqual({ width: 300, height: 200 });
    expect([roomFor(0, 3), roomFor(MOST_PICTURES - 1, 3), roomFor(MOST_PICTURES, 3)]).toEqual([3, 1, 0]);
  });
});

describe('the line', () => {
  const [a, b] = ['studio/vision/marks/quay-gate/2026-12-27-1801-picture-aaaaaaaa.png', 'studio/vision/marks/quay-gate/2026-12-27-1801-picture-bbbbbbbb.jpg'];
  it('names each picture behind the words, and is read again', () => {
    expect(takePictureMarks(`dark${pictureMarks([a, b])}`)).toEqual({ rest: 'dark', pictures: [a, b] });
    const line = noteLine({ id: 'quay-gate', words: 'dark', file: DOOR, named: true }, new Date(2026, 11, 27, 18, 1), [a, b]);
    expect(line).toBe(`- [ ] 2026-12-27 18:01 | quay-gate | dark [on \`${DOOR}\`] {picture ${a}} {picture ${b}}`);
    expect(readNotes(line).items[0]).toMatchObject({ words: 'dark', file: DOOR, pictures: [a, b] });
    expect(readNotes(`${line.replace('[ ]', '[x]')} -> lighter`).items[0]).toMatchObject({ words: 'dark', pictures: [a, b], done: true, answer: 'lighter' });
  });
  it('names up to three files, and of more their folder', () => {
    const files = ['a', 'b', 'c', 'd'].map((x) => `studio/output/opening/${x}.png`);
    expect(onFiles(files.slice(0, 2))).toContain(`[on \`${files[0]}\`, \`${files[1]}\`]`);
    expect(namedFiles(files)).toEqual(['studio/output/opening/']);
    expect(takeOnFiles(`On "2 new pictures": good${onFiles(files.slice(0, 2))}`)).toEqual({ rest: 'On "2 new pictures": good', files: files.slice(0, 2) });
    const line = noteLine({ id: 'film', words: 'On "4 new pictures": good', files }, new Date(2026, 11, 27, 18, 1));
    expect(readNotes(line).items[0]).toMatchObject({ words: 'On "4 new pictures": good', files: ['studio/output/opening/'] });
  });
  it('has no loose colon where there are no words', () => {
    expect(sayingOn('X', '')).toBe('On "X"');
  });
});

describe('the server', () => {
  it('takes only pictures, under names of its own', () => {
    expect(() => takePicture(f.root, { id: '../../x', data: PNG.toString('base64') })).toThrow();
    expect(() => takePicture(f.root, { id: 'pic-html-1', data: Buffer.from('<script>').toString('base64') })).toThrow();
    expect(() => layPictures(f.root, '../notes', '2026-12-27 18:01', [arrive()])).toThrow();
    expect(() => pictureIds(['../a'])).toThrow();
    expect(() => layPictures(f.root, 'quay-gate', '2026-12-27 18:01', ['never-came-1'])).toThrow(/not come/);
  });
  it('writes a note of pictures alone, once however often it is sent', async () => {
    const pictures = [arrive(), arrive()];
    await takeAnswer(f.root, reply('note', { pictures }));
    await takeAnswer(f.root, reply('note', { pictures }));
    const written = notes().split('\n').filter((l) => l.includes('{picture '));
    expect(written).toHaveLength(1);
    expect(marks().filter((x) => x.includes('-picture-'))).toHaveLength(2);
    expect(readNotes(written[0]).items[0].pictures).toHaveLength(2);
  });
  it('writes a note of a field once when its answer was lost', async () => {
    const before = notes().split('\n').length;
    const go = () => once(f.root, 'try-1-abcdef', async () => { await addNote(f.root, { id: 'quay-gate', words: 'again', pictures: [] }); return { ok: true }; });
    await go(); await go();
    expect(notes().split('\n').length).toBe(before + 1);
  });
  it('puts them into a verdict with a mark, into the note of words alone, and a question', async () => {
    await takeAnswer(f.root, reply('mark', { kind: 'verdict', file: DOOR, grade: 'liked', place: 'opening', words: 'this blue', pictures: [arrive()] }));
    const entry = text('studio/verdicts/opening.md');
    expect(entry).toMatch(/- \*\*pictures:\*\* \{picture studio\/vision\/marks\/quay-gate\/[\w-]+\.png\}/);
    expect(readVerdictPage('opening', entry).items.find((v) => v.words.includes('this blue'))).toMatchObject({ pictures: [expect.stringContaining('-picture-')] });
    await takeAnswer(f.root, reply('plain', { kind: 'verdict', file: DOOR, place: 'opening', pictures: [arrive()] }));
    expect(notes()).toMatch(/with a picture, picked nothing.*\{picture /);
    await takeAnswer(f.root, reply('marks', { kind: 'marks', shot: 'quay-gate', place: 'opening', marks: [], left: [1, 2], pictures: [arrive()] }));
  });
  it('shows them in the talk', async () => {
    const film = await assemble(f.root);
    expect(film.entries.filter((e) => e.pictures?.length).length).toBeGreaterThanOrEqual(3);
  });
  it('adds a picture to words that stand', async () => {
    await addNote(f.root, { id: 'quay-gate', words: 'the third lamp' });
    const e = (await assemble(f.root)).entries.find((x) => x.body === 'the third lamp')!;
    await takeAnswer(f.root, reply('more', { kind: 'finish', words: '', ref: e.again, pictures: [arrive()] }));
    expect(notes().split('\n').filter((l) => l.includes('the third lamp'))).toEqual([expect.stringMatching(/the third lamp \{picture [^}]+\}/)]);
  });
  it('says so when a picture is gone, and writes nothing', async () => {
    const id = arrive();
    rmSync(join(f.root, arriving(), `${id}.png`));
    const before = notes();
    await expect(addNote(f.root, { id: 'quay-gate', words: 'lost', pictures: [id] })).rejects.toThrow();
    expect(notes()).toBe(before);
  });
});

describe('the phone', () => {
  it('sends the pictures that follow a mark after it', async () => {
    let kept: string | null = null;
    const got: Reply[] = [];
    const box = outbox({ get: () => kept, set: (v) => { kept = v; } }, async (r) => { got.push(r); return true; });
    box.hold({ id: 'one', at: 1, card: 'c', title: 't', words: '', kind: 'green', shot: 's', value: 'yes' });
    box.say('one', 't', '', ['pic-1-abcdef']);
    expect(box.held()?.pictures).toEqual(['pic-1-abcdef']);
    box.release('one');
    await box.flush();
    box.done('one', 't', 'why', ['pic-1-abcdef', 'pic-2-abcdef']);
    await box.flush();
    expect(got.map((r) => [r.words, r.pictures?.length])).toEqual([['', 1], ['why', 2]]);
  });
  it('forgets the name of a try after an hour', () => {
    expect(Object.keys(living({ a: { id: '1', at: 0 }, b: { id: '2', at: 3_600_000 } }, 3_700_000))).toEqual(['b']);
  });
});
