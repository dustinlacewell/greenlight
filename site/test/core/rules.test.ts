/** Rules of the core on plain data. */
import { describe, expect, it } from 'vitest';
import { lookBackForm } from '../../../core/formats/lookbacks.ts';
import { unchecked } from '../../../core/formats/masters.ts';
import type { Piece } from '../../../core/formats/way.ts';
import { areasInOrder, piecesOfArea } from '../../../core/rules/film.ts';
import { answer, asked, glimpse, rank, type Group, type Spot } from '../../../core/rules/finds.ts';
import { inWords } from '../../../core/rules/hearing.ts';
import { staysBehind, step } from '../../../core/rules/kits.ts';
import { lacks } from '../../../core/rules/look-backs.ts';
import { darkSeconds, flashes, leaps, times } from '../../../core/rules/looking.ts';
import { leftOut, missing } from '../../../core/rules/masters.ts';
import { pick } from '../../../core/rules/moments.ts';
import { signsIn, thingsIn } from '../../../core/rules/named-things.ts';
import { leaks, telling } from '../../../core/rules/offer.ts';
import { follows, wanted } from '../../../core/rules/pace.ts';
import { numbered } from '../../../core/rules/said.ts';
import { bare, knownOf, scores, stem } from '../../../core/rules/search.ts';
import { signOf } from '../../../core/rules/signs.ts';

describe('words', () => {
  it('one word however it ends, and the common ones are left out', () => {
    expect(['moving', 'moves', 'moved'].map(stem)).toEqual(['mov', 'mov', 'mov']);
    expect(bare("The walls don't look like stone")).toEqual(['wall', 'ston']);
  });
  it('a rare word counts more than a common one', () => {
    const found = scores(new Map([['wall', 1], ['moss', 1]]), knownOf([['wall', 'stone'], ['wall', 'wet'], ['moss', 'green']]));
    expect(found.get(2)!).toBeGreaterThan(found.get(0)!);
  });
  it('a sign names a line whatever blanks stand around it', () => {
    expect(signOf('  a line ')).toBe(signOf('a line'));
    expect(signOf('a line')).toMatch(/^[0-9a-f]{4}$/);
  });
});

describe('the word list', () => {
  const thing = (name: string, ...also: string[]) => ({ name, names: [name, ...also], see: [], first: [] });
  it('finds the things named in a need, the longest name first, then the earliest', () => {
    expect(thingsIn('the sea wall is wet, and the lamp', [thing('lamp'), thing('wall'), thing('quay', 'sea wall')]).map((t) => t.name)).toEqual(['quay', 'wall', 'lamp']);
  });
  it('a sign is meant only where two words and more agree', () => {
    const signs = [{ seen: 'the stone looks like plastic', cause: 'no grain', first: [] }, { seen: 'water moves too fast', cause: 'scale', first: [] }];
    expect(signsIn('my stone looks like plastic', signs).map((s) => s.cause)).toEqual(['no grain']);
    expect(signsIn('the stone is cold', signs)).toEqual([]);
  });
});

describe('what is found', () => {
  const spots = new Map<number, Spot>([[0, { page: 0, line: 1, heading: '', fault: false }], [1, { page: 0, line: 9, heading: '', fault: false }], [2, { page: 1, line: 3, heading: '', fault: true }], [3, { page: 2, line: 1, heading: '', fault: false }]]);
  const kinds = new Map<number, Group>([[0, 'stands'], [1, 'craft'], [2, 'facts']]);
  const none = new Map<number, number>();
  const ranked = rank({ spots, kinds, passages: new Map([[0, 1], [1, 2], [2, 2], [3, 2]]), pages: none, heads: none, lifted: none });
  it('puts what stands before the library, and calls a fault of the craft a fault', () => {
    expect(ranked.map((f) => [f.page, f.line, f.group])).toEqual([[0, 9, 'stands'], [1, 3, 'faults'], [2, 1, 'facts'], [0, 1, 'stands']]);
  });
  it('tells each page once, by its best passage', () => {
    expect(answer(ranked).first.map((f) => [f.page, f.line])).toEqual([[0, 9], [1, 3], [2, 1]]);
    expect(Object.values(answer(ranked).more).flat()).toEqual([]);
  });
  it('the words of the need weigh more than other names of its things', () => {
    expect([...asked(['wall'], ['stone', 'wall'])]).toEqual([['stone', 0.2], ['wall', 1]]);
  });
  it('shows the piece of a long passage that holds what was asked for', () => {
    const words = Array.from({ length: 100 }, (_, k) => `w${k}`);
    const shown = glimpse(words, words.map((_, k) => k === 60));
    expect(shown).toContain('w60');
    expect([shown.startsWith('... '), shown.endsWith(' ...'), shown.split(' ').length]).toEqual([true, true, 26]);
    expect(glimpse(['short'], [false])).toBe('short');
  });
});

describe('what a machine sees in a film', () => {
  it('black that lasts half a second or more', () => {
    expect(darkSeconds([0.5, 0, 0, 0.5, 0, 0.5, 0, 0], 4)).toEqual([[0.25, 0.75], [1.5, 2]]);
  });
  it('a light that jumps and stays', () => {
    expect(leaps([...Array(12).fill(0.2), ...Array(12).fill(0.6)], 12)).toEqual([1]);
    expect(leaps(Array(24).fill(0.2), 12)).toEqual([]);
  });
  it('flashes within one second', () => {
    expect(flashes(Array.from({ length: 24 }, (_, k) => (k % 4 < 2 ? 0.2 : 0.8)), 24)[0]).toBeGreaterThan(3);
    expect(flashes(Array(24).fill(0.5), 24)).toEqual([0, 0]);
    expect(times([1, 2, 3, 4, 5, 6, 7, 8])).toBe('1.0, 2.0, 3.0, 4.0, 5.0, 6.0 and 2 more');
  });
  it('takes the picture that is unlike the others, so that a flash slips through no gap', () => {
    const pictures = Array.from({ length: 21 }, (_, k) => new Uint8Array(16).fill(k === 7 ? 200 : 20));
    expect(pick(pictures, 6, 4)).toContain(7);
    expect(pick(Array.from({ length: 21 }, () => new Uint8Array(16)), 6, 4)).toEqual([0, 10, 20]);
  });
});

describe('a sound in words', () => {
  it('says how loud and how high, and where it strikes', () => {
    expect(inWords(Array(20).fill(-90), [], [], 0.1)).toEqual(['No sound.']);
    const whole = [...Array(20).fill(-50), ...Array(20).fill(-15)];
    expect(inWords(whole, whole, Array(40).fill(-90), 0.1)).toEqual(['0:00.0 to 0:02.0: very quiet, deep', '0:02.0 to 0:04.0: loud, deep', 'sudden blows at 0:02.0']);
  });
});

describe('a piece held against the masters', () => {
  const boat = { name: 'boat', places: [], program: '', picture: '', text: '', must: new Map([['1', 'a red keel'], ['2', 'a wet deck'], ['3', 'a sail']]) };
  const record = { ...unchecked('x.mp4', ['boat']), seen: { 'boat 1': { word: 'yes' as const, saw: '' }, 'boat 2': { word: 'weak' as const, saw: '' } } };
  it('tells what is weak, lost or not looked at, unless it is left out on purpose', () => {
    expect(missing(record, [boat])).toEqual(['boat 2 is weak: a wet deck', 'boat 3 was not looked at: a sail']);
    expect(missing({ ...record, without: { 'boat 3': 'it is taken down here' } }, [boat])).toEqual(['boat 2 is weak: a wet deck']);
    expect(leftOut({ ...record, without: { 'boat 3': 'it is taken down here' } }, [boat])).toEqual(['a sail Left out on purpose: it is taken down here']);
  });
});

describe('a kit', () => {
  it('leaves behind caches, hidden files and what it names', () => {
    expect(['a/.git/x', 'a/__pycache__/x.pyc', 'a/x.LOCK'].map((p) => staysBehind(p))).toEqual([true, true, true]);
    expect(['a/b.png', 'a/old/c.py', 'a/new/c.py'].map((p) => staysBehind(p, ['*.png', 'a/old/']))).toEqual([true, true, false]);
  });
  it('writes over nothing that the production changed', () => {
    expect([step('new', undefined, undefined), step('new', 'new', 'old'), step('new', 'old', 'old'), step('old', 'ours', 'old'), step('new', 'ours', 'old'), step('new', 'ours', undefined)])
      .toEqual(['new', 'same', 'changed', 'kept', 'left', 'left']);
  });
});

describe('a look-back that is enough', () => {
  const page = '1. **What happened:** rain\nchanged: stock/a.py\nNothing won: it was all done in the very same way before\nWe learned that rain hides, so from now on we wait.\n';
  const all = { fresh: true, changed: 1, kept: 0 };
  it('is new, changed something real, and says what was won or why nothing', () => {
    expect(lacks(page, all)).toEqual([]);
    expect(lacks(page, { ...all, fresh: false, changed: 0 })).toEqual([expect.stringContaining('older than this piece'), expect.stringContaining('no file that was really changed')]);
    expect(lacks(page.replace(/Nothing won.*\n/, 'Won: a lamp that flickers like fire -> kept: stock/lamp.py\n'), all)).toEqual([expect.stringContaining('nothing new stands where it says')]);
    expect(lacks(lookBackForm('light-1', '2027-03-02'), all)).toEqual(['the look-back is still the empty form']);
  });
});

describe('the order of the film', () => {
  it('has the areas the work names first, and then each piece that holds work', () => {
    expect(areasInOrder('1. b: one\n2. gone: two\n', ['a', 'b', '_old', '.x'])).toEqual(['b', 'a']);
    const listed: Piece[] = [{ piece: 'boat', name: 'Boat', seconds: 4, state: 'planned', happens: '' }];
    const inside: Record<string, string[]> = { boat: [], quay: ['idea.md'], gate: ['room'], junk: ['a.png'], room: ['idea.md'], tools: ['idea.md'] };
    expect(piecesOfArea(listed, Object.keys(inside), ['tools'], (f) => inside[f]).map((p) => p.piece)).toEqual(['boat', 'quay', 'gate']);
  });
});

describe('what was said', () => {
  it('two things of one name are counted', () => {
    expect(numbered([{ id: 'a', words: '1' }, { id: 'a', words: '2' }, { id: 'b', words: '3' }]).map((s) => s.id)).toEqual(['a', 'a#2', 'b']);
  });
});

describe('what still sticks to a page that is offered', () => {
  it('names, in any dress, addresses, days, files, and the words of the patron', () => {
    const found = leaks('Seen in First-Boat on 2027-03-02.\nWrite a@b.org about wall.png:\nthe wall is far, too close to us.\n', ['first boat'], ['The wall is far too close to us!']);
    expect(found.map((l) => [l.line, l.what])).toEqual([[1, 'a day'], [1, 'a name of the film'], [2, 'a file of the production'], [2, 'a mail address'], [3, "the patron's words"]]);
  });
  it('a short or common name gives nothing away, nor does a department', () => {
    expect(telling(['sea', 'film', 'light', 'harbour', 'harbour'], ['light'])).toEqual(['harbour']);
  });
});

describe('the pace of the week', () => {
  const week = { starts: new Date(2027, 2, 1), ends: new Date(2027, 2, 8), from: 0, aim: 96 };
  const middle = +new Date(2027, 2, 4, 12);
  it('goes straight from where the count began to the aim', () => {
    expect([wanted(week, middle), wanted({ ...week, from: 16 }, middle)].map((v) => Math.round(v!))).toEqual([48, 56]);
    expect([follows(50, 48), follows(60, 48).split(':')[0], follows(40, 48).split(':')[0]]).toEqual(['on the line', 'over', 'under']);
  });
});
