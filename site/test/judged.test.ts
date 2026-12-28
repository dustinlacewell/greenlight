/** What their verdicts do on the phone: what counts as made, which is the better judged, and the two-sided talk. */
import { describe, expect, it } from 'vitest';
import type { Entry, Grade, Media, Scene, Shot } from '../shared/types.ts';
import { nextLine, outcomes } from '../src/deck/outcomes.ts';
import { readyLengths, readyName } from '../src/film/phone/ready.ts';
import { begun } from '../src/film/phone/scale.ts';
import { standing, stillMade } from '../src/film/standing.ts';
import { bubbles, versions } from '../src/shot/phone/talk.ts';

const film = (path: string, shownAt: number | undefined, grade?: Grade): Media => ({ path, kind: 'video', mtime: 1, size: 1, shownAt, grade });
const still = (path: string, grade?: Grade): Media => ({ path, kind: 'image', mtime: 1, size: 1, grade });
const shot = (media: Media[]): Shot => ({ id: 'a', name: 'A', seconds: 30, state: 'test', line: '', media, pages: [], best: media[0] });
const scene = (...shots: Shot[]): Scene => ({ id: 's', name: 'The opening', seconds: 180, domain: '', knows: '', shots, shelf: [] });

describe('what is refused is not made', () => {
  it('a shot whose newest judged film is refused does not count', () => {
    const s = shot([film('old.mp4', 1, 'liked'), film('new.mp4', 2, 'refused')]);
    expect(stillMade(s)).toBe(false);
    expect(begun(scene(s))).toBe(false);
  });
  it('counts again once something newer has been shown', () => {
    expect(stillMade(shot([film('no.mp4', 2, 'refused'), film('next.mp4', 3)]))).toBe(true);
    expect(stillMade(shot([film('no.mp4', 2, 'refused'), film('older.mp4', 1)]))).toBe(false);
    expect(stillMade(shot([film('no.mp4', 2, 'refused'), film('trial.mp4', undefined)]))).toBe(false);
  });
  it('an older refusal does not undo a newer yes', () => expect(stillMade(shot([film('no.mp4', 1, 'refused'), film('yes.mp4', 2, 'liked')]))).toBe(true));
  it('a shot with nothing judged counts', () => expect(stillMade(shot([still('a.png')]))).toBe(true));
});

describe('the best judged one', () => {
  const all = [film('mixed', 9, 'mixed'), film('new', 8), film('liked', 2, 'liked'), film('loved', 1, 'loved'), film('refused', 10, 'refused')];
  it('is loved, liked, the newest unjudged, mixed, and refused last', () => {
    const order: string[] = [];
    for (let left = all; left.length; left = left.filter((m) => m.path !== order.at(-1))) order.push(standing(left)!.path);
    expect(order).toEqual(['loved', 'liked', 'new', 'mixed', 'refused']);
  });
});

const entry = (e: Partial<Entry> & Pick<Entry, 'id' | 'kind' | 'ts'>): Entry => ({ who: '', when: '2026-12-26 12:00', body: e.id, links: ['a'], ...e });

describe('the talk of a shot', () => {
  it('puts theirs on one side and ours on the other, oldest first', () => {
    const said = bubbles([
      entry({ id: 'verdict', kind: 'patron', ts: 20, grade: 'liked', came: { words: 'It became rock.', ts: 30 } }),
      entry({ id: 'shown', kind: 'shown', ts: 10, file: 'a.mp4' }),
      entry({ id: 'paper', kind: 'maker', ts: 15 }),
    ]);
    expect(said.map((b) => [b.text, b.mine])).toEqual([['shown', false], ['verdict', true], ['It became rock.', false]]);
  });
  it('a verdict with no hour stands after the film it judged', () => {
    const said = bubbles([entry({ id: 'v', kind: 'patron', ts: 5, when: '2026-12-26', file: 'a.mp4' }),
      entry({ id: 's', kind: 'shown', ts: 10, file: 'a.mp4' })]);
    expect(said.map((b) => b.id)).toEqual(['s', 'v']);
  });
  it('puts what they had before them first, and keeps the rest behind', () => {
    const { theirs, rest } = versions(shot([still('try.png'), film('a.mp4', 1), film('b.mp4', 2, 'liked')]));
    expect(theirs.map((m) => m.path)).toEqual(['b.mp4', 'a.mp4']);
    expect(rest.map((m) => m.path)).toEqual(['try.png']);
  });
  it('puts the better judged of one showing first', () =>
    expect(versions(shot([film('one.mp4', 2), film('loved.mp4', 2, 'loved'), film('new.mp4', 3)])).theirs.map((m) => m.path)).toEqual(['new.mp4', 'loved.mp4', 'one.mp4']));
});

describe('after the last answer', () => {
  it('gives their words newest first, with our answer where there is one', () => {
    const rows = outcomes([entry({ id: 'first', kind: 'patron', ts: 1, note: { done: true, answer: 'Done so.' } }),
      entry({ id: 'last', kind: 'patron', ts: 2 }), entry({ id: 'ours', kind: 'shown', ts: 3 })], 5);
    expect(rows.map((r) => [r.theirs, r.ours])).toEqual([['last', undefined], ['first', 'Done so.']]);
  });
  it('never promises an hour that has gone by', () => {
    expect(nextLine('The opening', '21:30', new Date(2026, 11, 26, 20, 0))).toBe('Next: the opening, at 9:30\u00a0PM.');
    expect(nextLine('Market', '21:30', new Date(2026, 11, 26, 22, 0))).toBe('Next: Market. It was due at 9:30\u00a0PM.');
    expect(nextLine('', '21:30')).toBe('The work goes on.');
  });
});

describe('a new shot by taps', () => {
  it('has a name that no shot has', () => {
    expect(readyName(scene(shot([])), [])).toBe('Opening, shot 2');
    expect(readyName(scene(shot([])), ['opening, shot 2'])).toBe('Opening, shot 3');
  });
  it('offers the empty time beside the usual lengths', () => expect(readyLengths(105)).toEqual([15, 30, 60, 90, 105]));
});
