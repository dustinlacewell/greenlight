/** The talk rests at its newest words until a hand scrolls up. */
import { describe, expect, it } from 'vitest';
import type { Said } from '../shared/director.ts';
import { keyOf } from '../shared/embeds.ts';
import { atFoot, restsAfter, type Stand } from '../src/director/foot.ts';
import { partsOf } from '../src/director/parts.ts';
import { renewed } from '../src/director/rows.ts';

const stand = (top: number, height: number, room = 500): Stand => ({ top, height, room });

describe('the foot of the talk', () => {
  it('is near the end, not only at its last pixel', () => expect([500, 441, 440].map((top) => atFoot(stand(top, 1000)))).toEqual([true, true, false]));
  it('is kept while pictures find their size, also when that is told late', () => {
    expect(restsAfter(true, stand(500, 1000), stand(500, 1900))).toBe(true);
    expect(restsAfter(true, stand(500, 1000), stand(500, 1000, 300))).toBe(true);
  });
  it('is kept when something above gets shorter while more comes below', () => expect(restsAfter(true, stand(900, 1400), stand(700, 1200, 400))).toBe(true));
  it('is let go by a hand that scrolls up, and found again at the end', () => {
    expect(restsAfter(true, stand(500, 1000), stand(300, 1000))).toBe(false);
    expect(restsAfter(false, stand(300, 1000), stand(350, 1000))).toBe(false);
    expect(restsAfter(false, stand(300, 1000), stand(490, 1000))).toBe(true);
  });
});

describe('what stands in the talk stays when news come', () => {
  const said = (id: string): Said => ({ id, at: '2027-03-02 14:05', who: 'director', words: `![The boat](studio/output/${id}.mp4#t=2)\n![](studio/output/${id}.mp4)` });
  it('each film has the same name at every reading, and two seconds of one film have two', () => {
    const names = () => partsOf(said('a').words).flatMap((p) => (p.is === 'shown' ? p.of.map(keyOf) : []));
    expect(names()).toEqual(names());
    expect(names()).toEqual(['studio/output/a.mp4#2', 'studio/output/a.mp4#']);
  });
  it('earlier pages stay when the newest comes whole again', () => {
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(said);
    expect(renewed([a, b, c], [b, c, d])).toEqual([a, b, c, d]);
    expect(renewed([a], [c, d])).toEqual([c, d]);
    expect(renewed([a, b], [])).toEqual([]);
    expect(renewed([], [a])).toEqual([a]);
  });
});
