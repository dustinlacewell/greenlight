/** "Play how it was made": the forty seconds, what is left out, whose words stand where, and the address that gives it. */
import { utimesSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { PlayDraft } from '../server/read/play.ts';
import { playAnswer } from '../server/read/play.ts';
import { chosenLast, thin } from '../server/read/play-line.ts';
import { draftOf, pieces, quotesIn, wordsOn } from '../server/read/play-words.ts';
import { beatsOf, cueAt, fills, SILENT_LEAST, TOTAL } from '../src/desk/play/timing.ts';
import { cutWords } from '../src/desk/play/cut-words.ts';
import { excerpts } from '../src/desk/play/excerpts.ts';
import { brief, hang } from '../src/desk/play/strip-words.ts';
import { fixture, PNG } from './fixture.ts';

const draft = (path: string, mtime = 0, ...words: string[]): PlayDraft => ({ path, mtime, said: words.map((w) => ({ words: w })) });
const LONG = 'Closer now but the ropes running down to the hull still don\'t pull at anything. The water is wrong, and it moves like a sheet of plastic rather than like a tide.';

describe('the forty seconds', () => {
  const many = Array.from({ length: 24 }, (_, i) => draft(`${i}.png`, i, ...(i % 4 === 2 ? [LONG] : [])));
  it('fills forty seconds without a gap; words get the time to be read, silent drafts at least their least', () => {
    const beats = beatsOf(many);
    expect(beats.at(-1)!.to).toBeCloseTo(TOTAL, 0);
    beats.forEach((b, i) => expect(b.from).toBe(i ? beats[i - 1].to : 0));
    for (const b of beats) {
      if (!b.cues.length) expect(b.to - b.from).toBeGreaterThanOrEqual(SILENT_LEAST - 1e-9);
      for (const c of b.cues) expect(c.to - c.from).toBeGreaterThanOrEqual(Math.max(2.5, c.words.length / 15) - 1e-9);
    }
  });
  it('a few drafts take less than forty seconds rather than stand too long, and the last is not a blink', () => {
    const beats = beatsOf([draft('a'), draft('b'), draft('c'), draft('d')]);
    expect(beats.at(-1)!.to).toBe(17.5);
  });
  it('too many words for forty seconds: none is left out, each is cut short', () => {
    const beats = beatsOf(Array.from({ length: 20 }, (_, i) => draft(`${i}`, i, LONG)));
    expect(beats.every((b) => b.cues[0].words.length <= 42)).toBe(true);
  });
  it('words stop where a thought ends; the one that loses least is cut first; time left goes to the next sentence', () => {
    const weak = 'The way into the storm is slow and the storm by itself is far too small and it never frightens. Only grey.';
    const integration = "Closer now but the ropes running down to the hull still don't pull at anything. …";
    expect(excerpts([LONG, weak], 9)).toEqual([integration, 'The way into the storm is slow …']);
    expect(excerpts([LONG, weak], 15)).toEqual([integration, weak]);
    expect(excerpts(['It drags'], 40)).toEqual(['It drags']);
  });
  it('two words on one draft stand one after the other', () => {
    const [b] = beatsOf([draft('a', 0, 'no idea', 'looks cool')]);
    expect([cueAt(b, 0)?.words, cueAt(b, 2.6)?.words, cueAt(b, 99)?.words]).toEqual(['no idea', 'looks cool', 'looks cool']);
  });
  it('a cut keeps whole sentences, then whole words, and is seen', () => {
    expect(cutWords('It drags. You are trying to.', 12)).toBe('It drags. …');
    expect(cutWords('no idea who is at the oar', 15)).toBe('no idea who …');
    expect(cutWords('The way into the storm is slow and all of the storm is bad', 50)).toBe('The way into the storm is slow …');
    expect(cutWords('It drags', 12)).toBe('It drags');
    expect(LONG.startsWith(cutWords(LONG, 100).slice(0, -2))).toBe(true);
  });
  it('a picture fills its place unless too much of it would go', () => {
    expect([fills(2.39, 2.39), fills(2.39, 1.68), fills(1, 2.39)]).toEqual([true, true, false]);
  });
});

describe('the words under the strip', () => {
  it('no two touch and no line runs through words', () => {
    const items = [0, 3, 4, 5, 11, 16, 22].map((i) => ({ i, x: (i + 0.5) * 54, words: i === 0 ? 'It drags. You are' : 'Looks better but the ropes are not right' }));
    const hung = hang(items, 1300, 3);
    expect(hung.map((h) => h.i)).toEqual([0, 3, 4, 5, 11, 16, 22]);
    expect(hung.at(-1)!.left).toBe(true);
    expect(hung[1].row).toBeGreaterThan(hung[2].row);
    expect(hung[2].row).toBeGreaterThan(hung[3].row);
  });
  it('the first sentence, cut at a word', () => {
    expect(brief('It drags. You are', 34)).toBe('It drags');
    expect(brief('this is not very frightening, I think you', 34)).toBe('this is not very frightening …');
  });
});

describe('which drafts, and whose words', () => {
  it('leaves out near neighbours, never the ends, a film last, and never one with words', () => {
    const all = [['a-1.png', 0], ['a-2.png', 60], ['a-3.png', 120], ['b.mp4', 125], ['c.png', 2000], ['d.png', 5000]]
      .map(([path, m]) => ({ path: path as string, mtime: (m as number) * 1000, film: String(path).endsWith('mp4') || undefined }));
    expect(thin(all, 4, (f) => f.path === 'a-2.png').map((f) => f.path)).toEqual(['a-1.png', 'a-2.png', 'b.mp4', 'd.png']);
    expect(thin(all, 2, () => true)).toHaveLength(6);
  });
  it('only what stands in quotes is theirs', () => {
    const quotes = quotesIn('- **words:** "one  two" and "three" (2026)\n- **words:** none kept (teams/x.md)');
    expect(pieces('one  two', quotes)).toEqual(['one  two']);
    expect(pieces('one  two  three', quotes)).toEqual([]);
    expect(pieces('none kept (teams/x.md)', quotes)).toEqual([]);
  });
  it('a note goes to the file it names, the option picked, or what was last shown before it', () => {
    const drafts = [{ path: '3.mp4', mtime: 1 }, { path: '1.mp4', mtime: 2 }, { path: 'x.png', mtime: 500_000 }];
    const sent = [{ ts: 5, at: '', mark: '', file: '1.mp4', note: 'Option 1: A.' }, { ts: 5, at: '', mark: '', file: '3.mp4', note: 'Option 3: C.' }];
    expect(draftOf({ words: 'Picked options 3 and 1 of 3: best', ts: 10 }, drafts, sent)).toBe('3.mp4');
    expect(draftOf({ words: 'None of the 3: no', ts: 10 }, drafts, sent)).toBe('1.mp4');
    expect(draftOf({ words: 'darker', ts: 600_000, file: 'x.png' }, drafts, sent)).toBe('x.png');
    expect(draftOf({ words: 'darker', ts: 600_000 }, drafts, [])).toBe('x.png');
  });
  it('of the films shown together, the one they chose comes last', () => {
    const drafts = ['3', '1', '2', 'x'].map((path, i) => ({ path, mtime: i }));
    const sent = ['1', '2', '3'].map((file) => ({ ts: 5, at: '', mark: '', file, note: '' }));
    expect(chosenLast(drafts, (f) => f.path === '1', sent).map((d) => d.path)).toEqual(['3', '2', '1', 'x']);
  });
  it('what the site wrote in their name is not in their words', () => {
    const said = wordsOn([{ path: 'a.png', mtime: 1 }], [], new Set(),
      [{ words: 'None of the 3: these are fine', when: '2026-12-26 22:01', ts: 5, id: 's', done: true }], []);
    expect(said.get('a.png')).toEqual([{ words: 'these are fine', hour: '22:01', second: undefined }]);
  });
});

describe('the address', () => {
  const film = fixture();
  afterAll(film.remove);
  const ask = (path: string) => playAnswer(film.root, new URL(`http://x/api/studio/play/${path}`));
  it('is not offered with fewer than four drafts; with four it is, by file time, the words on their draft', async () => {
    expect((await ask('quay-gate?has')).body).toEqual({ has: false });
    expect((await ask('quay-gate')).status).toBe(404);
    const other = fixture();
    const dir = 'studio/output/opening/quay-gate';
    other.put(`${dir}/a.mp4`, PNG);
    other.put(`${dir}/b.mp4`, PNG);
    other.put(`${dir}/sound/c.mp4`, PNG);
    other.put(`${dir}/z.mp4`, PNG);
    utimesSync(join(other.root, dir, 'z.mp4'), 1000, 1000);
    const { status, body } = await playAnswer(other.root, new URL('http://x/api/studio/play/quay-gate'));
    other.remove();
    const drafts = (body as { drafts: PlayDraft[] }).drafts;
    expect([status, drafts[0].path, drafts.length]).toEqual([200, `${dir}/z.mp4`, 4]);
    expect(drafts.some((d) => d.path.includes('/sound/'))).toBe(false);
  });
  it('knows no other door', async () => {
    expect((await ask('..%2Fx')).status).toBe(404);
    expect((await ask('nobody')).status).toBe(404);
  });
});
