/** Each reader of the core on a small page: what it takes, and what it passes over. */
import { describe, expect, it } from 'vitest';
import { begun, begunLine, newestBegun } from '../../../core/formats/begun.ts';
import { readBoard, withStage } from '../../../core/formats/board.ts';
import { eventLine, events, nextId } from '../../../core/formats/feed.ts';
import { lineOf, shut, strangers, withAnswer, withLine } from '../../../core/formats/first-sight.ts';
import { gateQuestions, gateText, newestGate } from '../../../core/formats/gates.ts';
import { askedOf, changedFiles, isEmptyForm, learned, lookBackForm, nothingNew, openLines, won } from '../../../core/formats/lookbacks.ts';
import { lookerSays, masterOf, standsIn } from '../../../core/formats/masters.ts';
import { answered, answersChoice, readNotes, waits } from '../../../core/formats/notes.ts';
import { faults, head, what } from '../../../core/formats/pages.ts';
import { passagesOf } from '../../../core/formats/passages.ts';
import { questionText, readQuestions, withAnswer as withReply } from '../../../core/formats/questions.ts';
import { masked, worksIn } from '../../../core/formats/record.ts';
import { pieceOf, readSent, sentLine, withSent } from '../../../core/formats/sent.ts';
import { called, speaksTo, turns, turnText } from '../../../core/formats/talk.ts';
import { stamp, when } from '../../../core/formats/times.ts';
import { cameOf, entryText, putOnTop, verdicts, withCame, type Entry } from '../../../core/formats/verdicts.ts';
import { wants } from '../../../core/formats/wants.ts';
import { areaOrder, readWay, withPiece } from '../../../core/formats/way.ts';
import { readWords } from '../../../core/formats/wordlist.ts';

const NOW = new Date(2027, 0, 1, 12, 0);

describe('the head of a page', () => {
  it('tells what the page is about, and what keeps others from using it', () => {
    const page = '---\nwhat: a wall\nstate: argued\nbasis: seen\nfrom: a job\n---\n# The wall\n';
    expect([head(page)['what'], what(page), faults(page)]).toEqual(['a wall', 'a wall', []]);
    expect(faults('# The wall\n')).toEqual(['has no head']);
    expect(faults('---\nwhat: a wall\nstate: sure\n---\n')).toEqual(['has no `basis` line', 'has no `from` line', 'has a state that is none of raw, argued, signed']);
    expect(what('# The wall\n\nIt stands.')).toBe('The wall');
  });
});

describe('a time', () => {
  it('without a year is the newest such day, up to a day ahead', () => {
    expect(when('12-31 10:00', NOW)?.getFullYear()).toBe(2026);
    expect(when('01-02 10:00', NOW)?.getFullYear()).toBe(2027);
    expect(new Date(stamp('laid down 12-31 10:00', NOW)).getFullYear()).toBe(2026);
  });
  it('that the calendar does not have is none', () => {
    expect([when('2027-02-29 10:00', NOW), when('soon', NOW)]).toEqual([undefined, undefined]);
  });
});

describe('a page cut into passages', () => {
  it('puts the head first, and marks what tells of a fault', () => {
    const page = '---\nwhat: how a wall is lit from the side\n---\n# Walls\n\n## Faults we know\n\n- the stone looks like wet plastic\n\n## Light\n\n| what was seen | why it happens |\n|---|---|\n| a flat grey wall | the sun stands behind the lens |\n';
    const cut = passagesOf('a/walls.md', page);
    expect([cut.title, cut.what]).toEqual(['Walls', 'how a wall is lit from the side']);
    expect(cut.passages.map((p) => [p.heading, p.fault])).toEqual([['Walls', false], ['Faults we know', true], ['Light', true]]);
  });
  it('reads the words at the head of a program', () => {
    expect(passagesOf('stock/tool.py', '"""A wall that is built stone by stone."""\nimport os\n').passages.map((p) => p.text)).toEqual(['A wall that is built stone by stone.']);
  });
});

describe('verdicts', () => {
  const entry: Entry = { title: 'the wall', file: 'studio/output/a/b/wall.png', words: 'too "flat"', at: '2027-03-02 14:40', where: 'typed in the site', grade: 'mixed', about: ['light', 'matter'], pictures: '' };
  it('is read as it was written, the newest on top', () => {
    const page = putOnTop(putOnTop('# Light\n', entryText(entry)), entryText({ ...entry, title: 'the sea' }));
    expect(verdicts(page).map((v) => v.title)).toEqual(['the sea', 'the wall']);
    expect(verdicts(page)[1]).toMatchObject({ file: entry.file, words: "too 'flat'", at: entry.at, where: entry.where, grade: 'mixed', about: ['light', 'matter'], cameOfIt: '' });
  });
  it('what came of one is written into that one', () => {
    const page = putOnTop(putOnTop('# Light\n', entryText(entry)), entryText({ ...entry, title: 'the sea' }));
    const next = withCame(page, entryText(entry), 'lit from the side', '2027-03-03 09:00');
    expect(verdicts(next).map((v) => v.cameOfIt)).toEqual(['', 'lit from the side (2027-03-03 09:00)']);
    expect(cameOf(verdicts(next)[1].cameOfIt)).toEqual({ words: 'lit from the side', at: '2027-03-03 09:00' });
  });
  it('a heading without words, grade or file is no entry', () => {
    expect(verdicts('# Light\n\n## Notes of the day\n\nNothing.\n')).toEqual([]);
  });
});

describe('notes', () => {
  it('takes the second, the point, the files and the answer off the words', () => {
    const { items, bad } = readNotes('- [ ] 2027-03-02 14:00 | a/b | @12.4s (0.4,0.7) slower [on `studio/output/a/b/x.mp4`]\n- [x] 2027-03-02 15:00 | film | Answered in words, picked nothing: darker -> done (2027-03-02 16:00)\n- [ ] soon | film | no\n');
    expect(items[0]).toMatchObject({ about: 'a/b', second: 12.4, x: 0.4, y: 0.7, spoken: 'slower', files: ['studio/output/a/b/x.mp4'] });
    expect([waits(items[0]), answersChoice(items[0])]).toEqual([true, false]);
    expect(items[1]).toMatchObject({ done: true, answer: 'done', answeredAt: '2027-03-02 16:00' });
    expect([waits(items[1]), answersChoice(items[1])]).toEqual([false, true]);
    expect(bad).toHaveLength(1);
    expect(readNotes(answered(items[0].line, 'done', '2027-03-02 17:00')).items[0]).toMatchObject({ done: true, answer: 'done', spoken: 'slower' });
  });
});

describe('questions', () => {
  it('is written, read and answered; a later answer takes the place of an earlier one', () => {
    const asked = { sign: 'q-ab12', at: '2027-03-02 14:00', question: 'Dawn or dusk?', first: 'dawn', second: 'dusk', pick: 2 as const, about: 'harbour' };
    const page = withReply(withReply(`# Questions\n\n${questionText(asked)}`, 'q-ab12', 'dawn'), 'q-ab12', 'dusk');
    expect(readQuestions(page).items).toEqual([{ ...asked, picture: undefined, answer: 'dusk' }]);
    expect(readQuestions('## q-ab12\n- **question:** half\n').bad).toHaveLength(1);
  });
});

describe('the list of what was shown', () => {
  it('puts a new line on top, and knows where a file belongs', () => {
    const one = { at: '2027-03-02 14:00', file: 'studio/output/a/b/x.png', mark: 'abc', note: 'first' };
    const page = withSent(withSent('# Sent\n', sentLine(one)), sentLine({ ...one, note: 'second' }));
    expect(readSent(page).items.map((s) => s.note)).toEqual(['second', 'first']);
    expect([one.file, 'studio/output/a/x.png', 'studio/output/x.png'].map((f) => pieceOf(f, 'studio/output'))).toEqual(['a/b', 'a', 'film']);
  });
});

describe('the board and what goes with it', () => {
  it('reads the jobs, and a job that goes on after lying still begins anew', () => {
    const page = '| place | stage | who | began | minutes | hands over |\n|---|---|---|---|---|---|\n| a/b | parked | light-1 | 2027-03-01 10:00 | 40 min | a still |\n| a/b | at work | x |\n';
    expect(readBoard(page).items).toEqual([{ place: 'a/b', stage: 'parked', who: 'light-1', began: '2027-03-01 10:00', minutes: 40, handsOver: 'a still' }]);
    expect(readBoard(page).bad).toHaveLength(1);
    expect(readBoard(withStage(page, 'light-1', 'at work', '2027-03-02 09:00')!).items[0]).toMatchObject({ stage: 'at work', began: '2027-03-02 09:00' });
    expect(withStage(page, 'nobody', 'taken', '')).toBeUndefined();
  });
  it('the newest line of who began counts', () => {
    const line = (at: string, place: string) => begunLine({ at, job: 'light-1', place, departments: ['light', 'matter'] });
    const page = line('2027-03-02 09:00', 'a/b') + line('2027-03-02 10:00', 'a/c');
    expect([begun(page).length, newestBegun(page, 'light-1')?.place, newestBegun(page, 'sound-1')]).toEqual([2, 'a/c', undefined]);
  });
  it('reads wants, signed or not', () => {
    expect(wants('- [x] 2027-03-02 09:00 | light-1 | more lamps\n- [ ] 2027-03-02 09:00 | sound-1 | a bell\n').map((w) => [w.job, w.signed])).toEqual([['light-1', true], ['sound-1', false]]);
  });
});

describe('gates', () => {
  it('the newest answer counts, and one NO shuts', () => {
    const older = gateText({ at: '2027-03-02 09:00', gate: 'start', name: 'light-1', answers: ['yes, read'] });
    const newer = gateText({ at: '2027-03-02 10:00', gate: 'start', name: 'light-1', answers: ['yes', 'no: not yet'] });
    expect(newestGate(`# Gates\n\n${newer}\n${older}`, 'start', 'light-1')).toMatchObject({ isOpen: false, answers: ['yes', 'no: not yet'] });
    expect(newestGate(older, 'start')?.isOpen).toBe(true);
    expect(newestGate(older, 'start', 'sound-1')).toBeUndefined();
  });
  it('the questions of each gate are the numbered lines under its name', () => {
    expect([...gateQuestions('# Gates\n\n## start\n\n1. Read it?\n2. Seen it?\n\n## Why we ask\n\n1. no gate\n')]).toEqual([['start', ['Read it?', 'Seen it?']]]);
  });
});

describe('the way through', () => {
  it('reads the order of the areas', () => {
    expect(areaOrder('# Work\n\n1. harbour: the boat leaves\n2. `garden` : the gate\n')).toEqual([{ area: 'harbour', sentence: 'the boat leaves' }, { area: 'garden', sentence: 'the gate' }]);
  });
  it('finds the columns by their heads, and takes a new piece at the end of the table', () => {
    const page = '# Harbour\n\n| piece | name | seconds | state | what happens |\n|---|---|---|---|---|\n| `boat` | Boat | 4 | Finished? | it leaves |\n\nAfter.\n';
    expect(readWay(page).items).toEqual([{ piece: 'boat', name: 'Boat', seconds: 4, state: 'planned', happens: 'it leaves', written: 'Finished?' }]);
    const next = withPiece(page, { piece: 'quay', name: 'Quay', seconds: 3, state: 'planned', happens: 'they wave' })!;
    expect(readWay(next).items.map((p) => p.piece)).toEqual(['boat', 'quay']);
    expect(next.endsWith('\nAfter.\n')).toBe(true);
    expect(withPiece('# No table\n', readWay(page).items[0])).toBeUndefined();
  });
});

describe('a look-back', () => {
  const trades = ['light', 'sound'];
  it('the form that was laid down is empty', () => {
    const form = lookBackForm('light-1', '2027-03-02');
    expect([isEmptyForm(form), learned(form), won(form), openLines(form, trades)]).toEqual([true, '', [], []]);
  });
  it('tells what was changed, won, learned and asked of others', () => {
    const page = '1. **What happened:** it rained\n2. changed: stock/a.py, checks/b.md.\nWon: a lamp that flickers like fire -> kept: stock/lamp.py\n- [ ] light and sound: listen to it\n- [ ] cooks: more salt\nWe learned that rain hides, so from now on we wait.\n';
    expect(changedFiles(page)).toEqual(['stock/a.py', 'checks/b.md']);
    expect(won(page)).toEqual([{ what: 'a lamp that flickers like fire', file: 'stock/lamp.py' }]);
    expect(learned(page)).toBe('We learned that rain hides, so from now on we wait.');
    expect(openLines(page, trades)).toEqual(['- [ ] light and sound: listen to it']);
    expect(askedOf('- [ ] light, sound: both', trades)).toEqual(['light', 'sound']);
    expect([nothingNew('Nothing new: it was done before'), nothingNew('Nothing new: it was all done in the very same way before')])
      .toEqual(['', 'it was all done in the very same way before']);
  });
});

describe('talk in a room', () => {
  it('a turn asks something of those it calls, and the director speaks to all', () => {
    const page = turnText({ time: '14:00', who: 'light-1', words: 'Done. sound, quay: listen.' }) + 'loose line\n';
    const [turn] = turns(page);
    expect([turns(page).length, [...called(turn.words)]]).toEqual([1, ['sound', 'quay']]);
    expect(['sound-2', 'light-1', 'matter-1'].map((me) => speaksTo(me, turn))).toEqual([true, false, false]);
    expect(speaksTo('matter-1', { time: '14:01', who: 'director', words: 'Stop.' })).toBe(true);
    expect(speaksTo('matter-1', { time: '14:01', who: 'sound-1', words: 'all: stop.' })).toBe(true);
  });
});

describe('the feed', () => {
  const event = { id: 'light-1', when: '2027-03-02T10:00:00', who: 'light', what: 'post' as const, words: 'done', touches: ['sound'] };
  it('a broken line hides no other', () => {
    expect(events(`{"id": "x"\n${eventLine(event)}\n{"id":"a","when":"never","who":"b","what":"post"}\n`)).toEqual([event]);
  });
  it('each writer counts by their own events', () => {
    expect(nextId(['sound-2-3', 'sound-2-10', 'sound-7'], 'sound-2')).toBe('sound-2-11');
    expect(nextId([], 'light')).toBe('light-1');
  });
});

describe('masters', () => {
  it('lists what must be there and where it stands', () => {
    const page = '# Boat\n\nplaces: harbour, garden/gate\nprogram: `stock/boat.py`\npicture: boat.png\n\n## Must be there\n\n1. a red keel\n2. a wet deck\n\n## Notes\n\n3. not this\n';
    const boat = masterOf('boat', page)!;
    expect([boat.places, boat.program, [...boat.must.keys()]]).toEqual([['harbour', 'garden/gate'], 'stock/boat.py', ['1', '2']]);
    expect(['harbour', 'harbour/quay', 'garden/gate', 'garden'].map((w) => standsIn(boat, w))).toEqual([true, true, true, false]);
    expect(masterOf('note', '# Only words\n')).toBeUndefined();
    expect(lookerSays('Here:\nBoat 1 yes | the keel is red\n- boat 2: WEAK | dry\nboat 3 maybe\n')).toEqual({ 'boat 1': { word: 'yes', saw: 'the keel is red' }, 'boat 2': { word: 'weak', saw: 'dry' } });
  });
});

describe('the word list', () => {
  it('reads things with their other names, and signs of trouble', () => {
    const { things, signs } = readWords('## Things\n\n| thing | also | see | first |\n|---|---|---|---|\n| wall | stone, rampart | gate | `a.md` |\n\n## Signs\n\n| what you see | cause | first |\n|---|---|---|\n| looks like plastic | no grain | b.md |\n');
    expect(things).toEqual([{ name: 'wall', names: ['wall', 'stone', 'rampart'], see: ['gate'], first: ['a.md'] }]);
    expect(signs).toEqual([{ seen: 'looks like plastic', cause: 'no grain', first: ['b.md'] }]);
  });
});

describe('first sight', () => {
  it('a film may be shown once strangers saw what was meant in this very film', () => {
    let page = '# First sight\n\n- meant: a boat leaves\n';
    expect(shut(page, 'm1')).toBe('No stranger has said what happens in this film.');
    page = withAnswer(withLine(withLine(page, 'film', 'x.mp4 m1'), 'verdict', 'partly'), 'Stranger 1', '# A boat.');
    page = withLine(page, 'nobody saw', 'that it leaves');
    expect([lineOf(page, 'meant'), strangers(page)]).toEqual(['a boat leaves', ['A boat.']]);
    expect(shut(page, 'm2')).toBe('The film is another one than the strangers saw.');
    expect(shut(page, 'm1')).toContain('Strangers saw only a part');
    expect(shut(withLine(page, 'goes all the same', 'it is meant so'), 'm1')).toBe('');
    expect(shut(withLine(page, 'verdict', 'no'), 'm1')).toContain('Change the film.');
    expect(shut(withLine(page, 'verdict', 'same'), 'm1')).toBe('');
  });
});

describe('the record of the talks', () => {
  it('takes out codes, addresses and home folders', () => {
    expect(masked('key sk-abcdefghijklmnop mail a.b@c.de at C:\\Users\\sam\\film and /home/sam/x')).toBe('key (a code) mail (an address) at (home)\\film and (home)/x');
  });
  it('names what was spoken of most, and not inside another word', () => {
    expect(worksIn('light the boat, then the boat again; delight', ['light', 'boat', 'sound'])).toEqual(['boat', 'light']);
  });
});
