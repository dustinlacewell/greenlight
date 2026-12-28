import { describe, expect, it } from 'vitest';
import type { Shot } from '../shared/effort.ts';
import { interleave } from '../src/history/around/interleave.ts';
import { aboutFile, meanwhile, newerThan } from '../server/model/history/around.ts';
import { departmentsOf } from '../server/model/history/departments.ts';
import { placesOf } from '../server/model/history/places.ts';
import type { HistoryFacts, Room } from '../server/model/history/rows.ts';
import { namesOf, paragraphs, speaking } from '../server/model/history/speaks.ts';

const at = (stamp: string) => Date.parse(`2026-12-28T${stamp}`);
const voices = new Set(['tower', 'light', 'matter', 'director', 'light2']);
const hears = (path: string, text: string, near = true) => speaking(namesOf(path, voices), text, near).length > 0;
const DIR = 'studio/output/opening/door';

describe('what speaks of a file', () => {
  it('knows the whole name and the short ones', () => {
    expect(hears(`${DIR}/light2-20-forever.png`, 'ALL, light2-20-forever.png: it goes on.', false)).toBe(true);
    expect(hears(`${DIR}/light2-20-forever.png`, "from light2-20's eye")).toBe(true);
    expect(hears(`${DIR}/light-runs-down-the-pier-7.mp4`, 'LIGHT, runs-down-the-pier-7: the plug is gone')).toBe(true);
    expect(hears(`${DIR}/matter-the-wave-12.mp4`, 'MATTER, the wave (12): I watched it.')).toBe(true);
    expect(hears(`${DIR}/tower-13-the-porters.png`, 'TOWER, 13: the porters climb!')).toBe(true);
    expect(hears(`${DIR}/tower-17-the-river.png`, 'TOWER, 16 and 17: we go right.')).toBe(true);
  });
  it('never takes a longer number, another file of the number, or a number of something else', () => {
    expect(hears(`${DIR}/light2-2-a.png`, 'light2-20 stands')).toBe(false);
    expect(hears(`${DIR}/light2-20-forever.png`, 'light2-20-again.png stands')).toBe(false);
    expect(hears(`${DIR}/tower-13-the-porters.png`, 'TOWER: 13 per cent of the sky, at 13 s')).toBe(false);
    expect(hears(`${DIR}/matter-the-wave-12.mp4`, 'light-the-wave-12 is mine')).toBe(false);
    expect(hears(`${DIR}/sheet.png`, 'on the sheet one sees it')).toBe(false);
  });
  it('holds the short names only near the file', () => expect(hears(`${DIR}/tower-13-the-porters.png`, 'in tower-13 they are heaps', false)).toBe(false));
  it('parts a message to several', () => {
    expect(paragraphs('LIGHT, the lamp stands. MATTER: the stone lies. | One crowd.')).toEqual(['LIGHT, the lamp stands.', 'MATTER: the stone lies.', 'One crowd.']);
  });
});

const room: Room = {
  path: 'studio/areas/opening/door/room/talk.md', title: 'The door', said: [
    { ts: at('02:00'), who: 'director', text: 'Who draws the door?' },
    { ts: at('02:05'), who: 'light', text: 'light-the-door-1.png: the door burns.' },
    { ts: at('02:07'), who: 'director', text: 'LIGHT, the-door-1: yes, and more of it in the whole pier. MATTER: the wood shines too much, make it dull.' },
    { ts: at('02:20'), who: 'light', text: 'light-the-door-2.png: it burns deeper.' },
  ],
};
const file = (name: string, hour: string): Shot => ({ path: `${DIR}/${name}`, kind: 'image', mtime: at(hour) });
const files = [file('light-the-door-1.png', '02:04'), file('light-the-door-2.png', '02:19'), file('camera-9.png', '02:06'), file('camera-old.png', '11:00')];
const facts: HistoryFacts = {
  entries: [], hearts: [], steps: [], talks: [], rooms: [room], files, isTry: () => false, shot: (p) => files.find((f) => f.path === p), named: () => [], about: () => undefined,
  places: placesOf([], [], () => true), depts: departmentsOf(['light-and-air']),
};

describe('the conversation around a file', () => {
  it('is what brought it, what judged it, and what brought a newer one', () => {
    const found = aboutFile(facts, `${DIR}/light-the-door-1.png`, at('02:04'));
    expect(found.map((x) => [x.said.ts, x.why])).toEqual([[at('02:05'), 'brought'], [at('02:07'), undefined], [at('02:20'), 'newer']]);
    expect(found[1].part).toBe('LIGHT, the-door-1: yes, and more of it in the whole pier.');
    expect(newerThan(`${DIR}/light-the-door-1.png`, files)).toBe(`${DIR}/light-the-door-2.png`);
  });
  it('else is what the room said meanwhile, if it sat then', () => {
    expect(aboutFile(facts, `${DIR}/camera-9.png`, at('02:06'))).toEqual([]);
    expect(meanwhile(facts, `${DIR}/camera-9.png`, at('02:06'))?.some.length).toBe(3);
    expect(meanwhile(facts, `${DIR}/camera-old.png`, at('11:00'))).toBeUndefined();
  });
  it('has the patron’s words at their moment', () => {
    const out = interleave([{ ts: 1 }, { ts: 5 }], [{ ts: 9, key: 'b', node: 0 }, { ts: 3, key: 'a', node: 0 }]);
    expect(out.map((i) => i.ts)).toEqual([1, 3, 5, 9]);
  });
});
