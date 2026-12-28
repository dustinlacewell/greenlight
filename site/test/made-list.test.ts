/** The list of what stands behind each shot. */
import { afterAll, describe, expect, it } from 'vitest';
import { madeList, madeListAnswer } from '../server/read/made-list.ts';
import { fixture } from './fixture.ts';

const f = fixture();
afterAll(f.remove);
const DIR = 'studio/output/opening/quay-gate';
const of = async (id: string) => (await madeList(f.root)).find((r) => r.shot === id);

describe('the list of what stands behind each shot', () => {
  it('leaves out a shot with nothing, and what a shot does not have', async () => {
    expect((await madeList(f.root)).map((r) => r.shot)).toEqual(['quay-gate']);
    const door = await of('quay-gate');
    expect(door?.made).toMatchObject({ makers: 0 });
    expect(door?.made?.seen).toBeGreaterThan(0);
    expect(door).not.toHaveProperty('play');
    expect(door).not.toHaveProperty('watched');
  });
  it('has the drafts as soon as there are enough of them, with the first as its picture', async () => {
    for (const n of [1, 2, 3, 4]) f.put(`${DIR}/try-${n}.mp4`, `film ${n}`);
    const play = (await of('quay-gate'))!.play!;
    expect(play.drafts).toBeGreaterThanOrEqual(4);
    expect(play.pic.path.startsWith(DIR)).toBe(true);
  });
  it('has the film a stranger watched, and the first thing they thought', async () => {
    f.put(`${DIR}/door.stranger.md`, '---\nwhat: a stranger\n---\n## Seen\n- 0 | | A wall of doors.\n- 2 | lost | Where is up?\n');
    expect((await of('quay-gate'))!.watched).toMatchObject([{ path: `${DIR}/door.mp4`, thoughts: 2, first: 'A wall of doors.' }]);
  });
  it('is kept while the film stays the same, for a minute at most', () => {
    const first = madeListAnswer(f.root, 'a', 1000);
    expect(madeListAnswer(f.root, 'a', 2000)).toBe(first);
    const second = madeListAnswer(f.root, 'b', 3000);
    expect(second).not.toBe(first);
    expect(madeListAnswer(f.root, 'b', 64_000)).not.toBe(second);
  });
});
