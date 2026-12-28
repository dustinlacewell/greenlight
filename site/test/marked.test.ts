/** A frame they drew on, from the answer to the note, its two files and the talk. */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { sounds } from '../server/media/sound.ts';
import { frames } from '../server/media/frame.ts';
import { assemble } from '../server/model/assemble.ts';
import { readNotes } from '../server/read/notes.ts';
import { takeAnswer } from '../server/write/answer.ts';
import { noteLine } from '../server/write/notes.ts';
import { fixture } from './fixture.ts';

const f = fixture();
afterAll(f.remove);
const FILM = 'studio/output/opening/quay-gate/test.mp4';
const full = join(f.root, FILM);
execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=1280x536:rate=24:duration=2', '-pix_fmt', 'yuv420p', full]);
const text = (rel: string) => readFileSync(join(f.root, rel), 'utf8');
const line = [[0.25, 0.5], [0.75, 0.5]];
const reply = (id: string, more: object = {}) => ({ id: `frame-${id}`, at: Date.now(), card: 'frame:x', title: 'The frame at 0:01', words: 'too dark here', kind: 'note',
  thing: 'quay-gate', file: FILM, frame: { second: 1.042, lines: [line] }, ...more });
const files = () => { const dir = join(f.root, 'studio/vision/marks/quay-gate'); return existsSync(dir) ? readdirSync(dir).sort() : []; };

describe('the line of a note', () => {
  const at = new Date(2026, 11, 27, 3, 10);
  const read = (l: string) => readNotes(l).items[0];
  const marked = 'studio/vision/marks/quay-gate/2026-12-27-0310-at-45s-abcdef.png';
  it('names the picture, and is read again', () => {
    const l = noteLine({ id: 'quay-gate', words: 'too large', file: FILM, second: 45.042, marked }, at);
    expect(l).toBe(`- [ ] 2026-12-27 03:10 | quay-gate | @45.042s too large [on \`${FILM}\`] {marked ${marked}}`);
    expect(read(l)).toMatchObject({ id: 'quay-gate', words: 'too large', file: FILM, second: 45.042, marked });
  });
  it('may stand without words, and only then', () => {
    expect(read(noteLine({ id: 'quay-gate', words: '', file: FILM, second: 45, marked }, at))).toMatchObject({ words: '', second: 45, file: FILM, marked });
    expect(() => noteLine({ id: 'quay-gate', words: ' ', file: FILM, second: 45 }, at)).toThrow();
  });
  it('is still read when the crew has answered it', () => {
    const l = noteLine({ id: 'quay-gate', words: 'too large', file: FILM, second: 45, marked }, at).replace('[ ]', '[x]');
    expect(read(`${l} -> made smaller`)).toMatchObject({ words: 'too large', marked, done: true, answer: 'made smaller' });
  });
  it('without a drawing is written and read as before', () => {
    const l = noteLine({ id: 'quay-gate', words: 'darker', file: 'a.mp4', second: 2.5, x: 0.5, y: 0.25 }, at);
    expect(l).toBe('- [ ] 2026-12-27 03:10 | quay-gate | @2.5s (0.500,0.250) darker [on `a.mp4`]');
    expect(read(l).marked).toBeUndefined();
    expect(read('- [x] 2026-12-26 12:00 | quay-gate | @2.5s (0.5,0.25) darker [on `a.mp4`] -> done: darker'))
      .toMatchObject({ words: 'darker', second: 2.5, x: 0.5, y: 0.25, file: 'a.mp4', answer: 'done: darker' });
  });
});

describe('a frame', () => {
  it('is cut at any second, with those beside it, and only inside the film', async () => {
    const film = await sounds().info(full);
    expect(film).toMatchObject({ fps: 24, frames: 48, width: 1280, height: 536 });
    const cut = frames(f.root);
    const one = await cut.at(full, 1.042, film);
    expect(one).toMatch(/-f25\.jpg$/);
    for (const n of [23, 24, 26, 27]) expect(existsSync(one!.replace('-f25', `-f${n}`))).toBe(true);
    expect(existsSync((await cut.at(full, 1.99, film))!)).toBe(true);
    for (const bad of [-1, 9, Number.NaN]) expect(await cut.at(full, bad, film)).toBeUndefined();
  });
});

describe('a marked frame that was sent', () => {
  it('is one note with its lines and its picture beside it, however often it comes', async () => {
    await Promise.all([takeAnswer(f.root, reply('one')), takeAnswer(f.root, reply('one'))]);
    await takeAnswer(f.root, reply('one'));
    const [json, png] = files();
    expect(files()).toHaveLength(2);
    expect(JSON.parse(text(`studio/vision/marks/quay-gate/${json}`))).toEqual({ file: FILM, second: 1.042, words: 'too dark here', strokes: [line] });
    expect(text('studio/vision/notes.md').match(/too dark here/g)).toHaveLength(1);
    expect(text('studio/vision/notes.md')).toContain(`@1.042s too dark here [on \`${FILM}\`] {marked studio/vision/marks/quay-gate/${png}}`);
    const film = await sounds().info(join(f.root, 'studio/vision/marks/quay-gate', png));
    expect(film).toMatchObject({ width: 1280, height: 536 });
    const dot = execFileSync('ffmpeg', ['-v', 'error', '-i', join(f.root, 'studio/vision/marks/quay-gate', png), '-vf', 'crop=1:1:640:268', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
    expect(dot.toString('hex')).toBe('ff3fd8');
    expect(assemble(f.root).entries.find((e) => e.note?.marked)).toMatchObject({ body: 'too dark here', note: { second: 1.042, file: FILM } });
  });
  it('needs no words, and words need no line', async () => {
    await takeAnswer(f.root, reply('mute', { words: '' }));
    await takeAnswer(f.root, reply('said', { words: 'only said', frame: { second: 0, lines: [] } }));
    expect(files()).toHaveLength(6);
    expect(text('studio/vision/notes.md')).toMatch(/only said \[on/);
    expect(assemble(f.root).entries.filter((e) => e.note?.marked)).toHaveLength(3);
  });
  it('does not judge the film: its card goes on waiting', () => {
    f.put('studio/verdicts/sent.md', `# Shown\n\n- 2026-12-26 16:00 | \`${FILM}\` | 1b5cfb | A move\n`);
    expect(assemble(f.root).waiting.some((w) => w.file === FILM)).toBe(true);
  });
  it('keeps the lines where the film is gone', async () => {
    await takeAnswer(f.root, reply('gone', { words: 'gone', file: 'studio/output/opening/quay-gate/away.mp4' }));
    expect(text('studio/vision/notes.md')).toMatch(/gone \[on `[^`]+away\.mp4`\] \{marked [^}]+\.json\}/);
  });
  it('is refused when it is not one', () => {
    for (const bad of [{ words: '', frame: { second: 1, lines: [] } }, { frame: { second: -1, lines: [line] } }, { frame: { second: 1, lines: 'x' } }, { frame: null },
      { file: undefined }, { file: 'studio/output/opening/quay-gate/door.png' }, { file: '../x.mp4' }, { thing: '../x' }]) {
      expect(() => takeAnswer(f.root, reply('bad', bad))).toThrow();
    }
  });
});
