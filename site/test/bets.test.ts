/** The crew's bets: what counts as the patron's choice, what stays sealed until then, and no trace of it without the setting. */
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { withProduction } from '../server/http/page.ts';
import { choosing, outcomeOf, readBets, showings, type Bets } from '../server/model/bets.ts';
import type { OptionLine } from '../server/model/bets.ts';
import { production, readSettings } from '../server/production.ts';
import { answerAt } from '../server/read/doors.ts';
import type { Note } from '../server/read/notes.ts';
import { servable } from '../server/read/studio-disk.ts';
import { stamp } from '../../core/formats/times.ts';
import type { Verdict } from '../server/read/verdicts.ts';
import { linesFor, toWaitFor } from '../src/desk/bet/say.ts';
import { fixture } from './fixture.ts';

afterEach(() => { production.extras = {}; });

const at = (hour: string) => stamp(`2027-03-01 ${hour}`);
const line = (n: number, hour: string, file = `${n}.mp4`): OptionLine =>
  ({ n, shot: 's', words: `N${n}`, file, ts: at(hour), at: `2027-03-01 ${hour}`, mark: '', note: '' });
const note = (hour: string, words: string): Note => ({ id: 's', words, when: '', ts: at(hour), done: false });
const verdict = (hour: string, file: string, grade: Verdict['grade'], words = ''): Verdict =>
  ({ kind: 'harbour', title: '', file, words, grade, about: '', ts: at(hour), when: '' });
const three = [line(1, '19:00'), line(2, '19:00'), line(3, '19:00')];

describe('what they chose', () => {
  const chose = (notes: Note[], verdicts: Verdict[] = []) =>
    choosing(showings(three, { notes, verdicts })[0], { notes, verdicts }, new Set(['that one']))?.chosen;

  it('picks, marks, and the better ones named beside "None of the 3"', () => {
    expect(chose([note('19:10', 'Picked options 1 and 3 of 3: 1 and 3 are best')])).toEqual([1, 3]);
    expect(chose([note('19:10', 'None of the 3: all fine. 1 and 2 are maybe better but the idea is right')])).toEqual([1, 2]);
    expect(chose([note('19:10', 'None of the 3: none are bad but none have it')])).toEqual([]);
    expect(chose([note('19:10', 'None of the 3: 1 and 2 are not better')])).toEqual([]);
    expect(chose([note('19:10', 'Judged 3 options: 1 liked, 2 loved, 3 mixed')])).toEqual([2]);
    expect(chose([note('19:10', 'Judged 3 options: 1 mixed, 2 refused, 3 not judged: meh')])).toEqual([]);
  });
  it('not yet: nothing said, one mark against one option, or a note taken back', () => {
    expect(chose([])).toBeUndefined();
    expect(chose([note('19:10', 'make it darker')])).toBeUndefined();
    expect(chose([], [verdict('19:10', '1.mp4', 'refused')])).toBeUndefined();
    expect(chose([note('19:10', 'Picked option 1 of 3'), note('19:11', 'Took back: Picked option 1 of 3')])).toBeUndefined();
  });
  it('verdicts alone: a good mark is a choice, and only their quoted words go with it', () => {
    const judged = { notes: [], verdicts: [verdict('19:10', '2.mp4', 'liked', 'that one')] };
    expect(choosing(showings(three, judged)[0], judged, new Set(['that one']))).toEqual({ chosen: [2], words: 'that one' });
    expect(choosing(showings(three, judged)[0], judged, new Set())?.words).toBe('');
  });
  it('what is sent after their choice is a new showing; without one, the same day is one showing', () => {
    const later = [...three, line(1, '21:00', 'a.mp4'), line(2, '21:00', 'b.mp4')];
    expect(showings(later, { notes: [], verdicts: [] })).toHaveLength(1);
    const judged = { notes: [note('20:00', 'None of the 3')], verdicts: [] };
    const [first, second] = showings(later, judged);
    expect([first.until, second.from, choosing(second, judged, new Set())]).toEqual([at('21:00'), at('21:00'), undefined]);
  });
  it('hit, half, missed', () => {
    expect([outcomeOf([2], 2), outcomeOf([1, 2], 1), outcomeOf([1, 3], 2), outcomeOf([], 1)]).toEqual(['hit', 'half', 'missed', 'missed']);
  });
  it('reads the page, a piece of an area too', () => {
    expect(readBets('# Bets\n\n## 2027-03-01 18:10 | harbour/quay\n- bet: 2\n- sure: fairly\n\n## broken\n- bet: 1\n'))
      .toEqual([{ shot: 'harbour/quay', ts: at('18:10'), bet: 2 }]);
  });
});

describe('the address', () => {
  const PAGE = 'studio/areas/bets.md';
  const film = fixture();
  afterAll(film.remove);
  const dir = 'studio/output/opening/quay-gate';
  film.put('studio/verdicts/sent.md', `# Shown\n\n${[3, 2, 1].map((n) => `- 2027-03-01 18:00 | \`${dir}/o${n}.mp4\` | abc123abc123 | Option ${n}: Gate ${n}. Words.`).join('\n')}\n`);
  film.put(PAGE, '# Bets\n\n## 2027-03-01 18:20 | quay-gate\n- bet: 2\n- why: the second thought\n\n## 2027-03-01 18:10 | quay-gate\n- bet: 1\n- why: the first thought\n');
  const ask = async () => {
    const { status, body } = await answerAt(film.root, { state: undefined, version: '' }, new URL('http://x/api/studio/bets'));
    return { status, body };
  };

  it('is not there without the setting, and the page is told nothing', async () => {
    expect((await ask()).status).toBe(404);
    expect(withProduction('<title>x</title>')).toContain('&quot;bets&quot;:false');
    expect(readSettings('{}', film.root).production.extras.bets).toBeUndefined();
    expect(readSettings(JSON.stringify({ site: { bets: PAGE } }), film.root).production.extras.bets).toBe(PAGE);
  });
  it('says that a bet stands and not which, until they have chosen; then the last bet counts', async () => {
    production.extras = { bets: PAGE };
    expect(withProduction('<title>x</title>')).toContain('&quot;bets&quot;:true');
    const before = await ask();
    expect(JSON.parse(before.body)).toEqual({ open: [], sealed: [{ shot: 'quay-gate', ts: at('18:00') }] });

    film.put('studio/vision/notes.md', '# Notes\n\n- [ ] 2027-03-01 18:30 | quay-gate | Picked option 2 of 3: the best\n');
    const after = JSON.parse((await ask()).body) as Bets;
    expect(after.sealed).toEqual([]);
    expect(after.open[0]).toMatchObject({ shot: 'quay-gate', name: 'The quay gate', bet: 2, outcome: 'hit', words: 'the best' });
    expect(after.open[0].options.map((o) => [o.name, o.chosen])).toEqual([['Gate 1', false], ['Gate 2', true], ['Gate 3', false]]);
  });
  it('the page of bets is never given as a page, wherever it lies', () => {
    expect(servable(film.root, PAGE)).toBeDefined();
    production.extras = { bets: PAGE };
    expect(servable(film.root, PAGE)).toBeUndefined();
  });
});

describe('the line where a choice is made', () => {
  it('waits for every choice not yet told, and shows it once it opens', () => {
    const open = { shot: 'a', ts: 1 } as Bets['open'][number];
    const bets: Bets = { open: [open], sealed: [{ shot: 'b', ts: 2 }] };
    expect(toWaitFor(bets, [{ thing: 'a', ts: 1 }, { thing: 'c', ts: 3 }])).toEqual(['c|3', 'b|2']);
    expect(linesFor(bets, { shot: 'b', ts: 2 }, new Set(['a|1']), new Set())).toEqual({ sealed: true, here: undefined, opened: open });
    expect(linesFor(bets, { shot: 'a', ts: 1 }, new Set(['a|1']), new Set())).toEqual({ sealed: false, here: open, opened: undefined });
    expect(linesFor(bets, undefined, new Set(['a|1']), new Set(['a|1'])).opened).toBeUndefined();
  });
});
