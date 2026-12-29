/** The film on the page and the film in the file: one change at a time, a newer file, a save that fails; and what is asked for first. */
import { describe, expect, it } from 'vitest';
import type { Cut } from '../shared/cut.ts';
import { again, amend, arrived, back, change, INSTEAD, NEWER, nowOf, opened, refused, retry, saved, sent, toSend, unsaved } from '../src/editor/keeping.ts';
import { row } from '../src/editor/row.ts';

const film = (...clips: string[]): Cut => ({ stands: {}, scenes: [{ id: 's', name: 'S', clips: clips.map((c) => ({ id: c, shot: c })) }] });
const file = (stamp: string, ...clips: string[]) => ({ ...film(...clips), stamp });
const start = opened(file('1', 'a'));
const [ab, abc] = [film('a', 'b'), film('a', 'b', 'c')];

describe('a change', () => {
  it('shows at once and goes to the file with the stamp that was read', () => {
    const k = change(start, ab);
    expect([nowOf(k), toSend(k), unsaved(k)]).toEqual([ab, { ...ab, stamp: '1' }, true]);
    const done = saved(sent(k), '2');
    expect([toSend(done), unsaved(done), done.stamp]).toEqual([undefined, false, '2']);
  });
  it('waits while another is on its way, and goes after it with the new stamp', () => {
    const two = change(sent(change(start, ab)), abc);
    expect(toSend(two)).toBeUndefined();
    expect(toSend(saved(two, '2'))).toEqual({ ...abc, stamp: '2' });
  });
  it('is undone and done again, and each goes to the file', () => {
    const k = saved(sent(change(start, ab)), '2');
    expect(toSend(back(k))).toEqual({ ...film('a'), stamp: '2' });
    expect(nowOf(again(back(k)))).toEqual(ab);
  });
  it('the name of a new scene is one step with the scene', () => expect(nowOf(back(amend(change(start, ab), abc)))).toEqual(film('a')));
});

describe('a save that fails', () => {
  const k = refused(sent(change(start, ab)), 'It was not saved.');
  it('is told, and the change stays on the page', () => expect([nowOf(k), k.said, unsaved(k), toSend(k)]).toEqual([ab, 'It was not saved.', true, undefined]));
  it('goes again when it is tried again, and with the next change', () => expect([toSend(retry(k)), toSend(change(k, abc))]).toEqual([{ ...ab, stamp: '1' }, { ...abc, stamp: '1' }]));
});

describe('a file that was changed elsewhere', () => {
  it('is taken in and told; undo has what was here', () => {
    const k = arrived(start, file('9', 'z'));
    expect([nowOf(k), k.said, k.stamp, nowOf(back(k)), unsaved(k)]).toEqual([film('z'), NEWER, '9', film('a'), false]);
  });
  it('a change that was not saved is told of', () => {
    const k = arrived(refused(sent(change(start, ab)), 'no'), file('9', 'z'));
    expect([k.said, nowOf(k), nowOf(back(k))]).toEqual([INSTEAD, film('z'), ab]);
  });
  it('waits while one is on its way', () => {
    const k = arrived(sent(change(start, ab)), file('9', 'z'));
    expect(nowOf(k)).toEqual(ab);
    expect(nowOf(refused(k, 'no'))).toEqual(film('z'));
  });
  it('our own writing, and a state that comes late, are no news', () => {
    const k = saved(sent(change(start, ab)), '2');
    expect([arrived(k, file('2', 'a', 'b')), arrived(k, file('1', 'a'))]).toEqual([k, k]);
  });
  it('while there is no file the scenes are those of the crew\'s list', () => expect(nowOf(arrived(opened(file('')), file('', 'n')))).toEqual(film('n')));
});

it('what is most wanted is asked for first, a few at a time, and nothing twice', async () => {
  const asked: string[] = [];
  const ends: (() => void)[] = [];
  const wants = row(1);
  const want = (key: string, rank: number) => wants.want(key, rank, () => { asked.push(key); return new Promise((r) => ends.push(r)); });
  const next = async () => { ends.shift()!(); await new Promise((r) => setTimeout(r)); };
  want('far', 2); want('in sight', 1); want('later', 2); want('later', 0);
  await new Promise((r) => setTimeout(r));
  want('later', 0);
  await next(); await next(); want('far', 0); await next();
  expect(asked).toEqual(['later', 'in sight', 'far']);
});
