import { afterAll, describe, expect, it } from 'vitest';
import { assemble } from '../server/model/assemble.ts';
import { addNote } from '../server/write/notes.ts';
import { noneLine, pickedLine, tookBackLine } from '../../core/formats/answers.ts';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixture, PNG } from './fixture.ts';

const DIR = 'studio/output/opening/quay-gate';
const f = fixture();
afterAll(f.remove);
const line = (hour: string, file: string, note: string) => `- 2026-12-26 ${hour} | \`${file}\` | 0b5cfa | ${note}\n`;
for (const x of ['a', 'b', 'c']) f.put(`${DIR}/${x}.mp4`, '01');
f.put(`${DIR}/old.png`, PNG);
const sent = join(f.root, 'studio/verdicts/sent.md');
writeFileSync(sent, `${readFileSync(sent, 'utf8')}\n${line('19:30', `${DIR}/c.mp4`, 'Option 3: the dune')}${line('19:30', `${DIR}/b.mp4`, 'Option 2: rock')}`
  + `${line('19:30', `${DIR}/a.mp4`, 'Option 1 of 3: one door')}${line('15:00', `${DIR}/old.png`, 'An earlier still')}`);
const timeline = join(f.root, 'studio/vision/timeline.json');
const pick = (path: string) => {
  const j = JSON.parse(readFileSync(timeline, 'utf8'));
  j.sections[0].scenes[0].shots[0].pick = path;
  writeFileSync(timeline, JSON.stringify(j));
};

describe('options of one shot', () => {
  it('are one choice, in the order of their numbers, and one row that waits', () => {
    const state = assemble(f.root);
    expect(state.choices.map((c) => [c.thing, c.options.map((o) => `${o.n} ${o.note}`)]))
      .toEqual([['quay-gate', ['1 one door', '2 rock', '3 the dune']]]);
    const rows = state.waiting.filter((w) => w.thing === 'quay-gate');
    // door.mp4 and old.png were shown before. The films of the choice take the film's place; old.png went to door.png, a later still.
    expect(rows.map((w) => [w.type, w.title])).toEqual([['choice', 'The opening: 3 to choose from']]);
  });
  it('leaves what waits once one is picked, and brings nothing earlier back', () => {
    pick(`${DIR}/b.mp4`);
    const state = assemble(f.root);
    expect(state.waiting.filter((w) => w.thing === 'quay-gate')).toEqual([]);
    expect(state.choices).toHaveLength(1);
  });
  it('a pick is a note and never a verdict', async () => {
    const before = assemble(f.root).entries.filter((e) => e.kind === 'patron' && !e.note).length;
    await addNote(f.root, { id: 'quay-gate', words: pickedLine(2, 3, 'the rock\n'), file: `${DIR}/b.mp4`, named: true }, new Date(2026, 11, 26, 19, 40));
    expect(readFileSync(join(f.root, 'studio/vision/notes.md'), 'utf8'))
      .toContain(`19:40 | quay-gate | Picked option 2 of 3: the rock [on \`${DIR}/b.mp4\`]`);
    expect(assemble(f.root).entries.filter((e) => e.kind === 'patron' && !e.note).length).toBe(before);
  });
  it('"none of these" takes the row away, and taking it back returns it', async () => {
    pick('');
    const rows = () => assemble(f.root).waiting.filter((w) => w.type === 'choice').length;
    const note = (words: string, minute: number) => addNote(f.root, { id: 'quay-gate', words }, new Date(2026, 11, 26, 19, minute));
    await note(noneLine(3, ''), 41);
    expect(rows()).toBe(0);
    await note(tookBackLine(noneLine(3, '')), 42);
    await note(tookBackLine(pickedLine(2, 3, 'the rock')), 43);
    expect(rows()).toBe(1);
    await note(noneLine(3, 'all too dark'), 44);
    expect(rows()).toBe(0);
  });
  it('two kept of three take the row away as well', async () => {
    const rows = () => assemble(f.root).waiting.filter((w) => w.type === 'choice').length;
    const note = (words: string, minute: number) => addNote(f.root, { id: 'quay-gate', words }, new Date(2026, 11, 26, 19, minute));
    await note(tookBackLine(noneLine(3, 'all too dark')), 45);
    await note('Picked options 1 and 3 of 3: these are best', 46);
    expect(rows()).toBe(0);
    expect(assemble(f.root).choices[0]).toMatchObject({ refused: false, several: true });
    await note(tookBackLine('Picked options 1 and 3 of 3: these are best'), 47);
    expect(rows()).toBe(1);
  });
  it('a "none" said before the options were shown does not count for them', () => {
    writeFileSync(sent, `${readFileSync(sent, 'utf8')}${line('20:00', `${DIR}/a.mp4`, 'Option 1: again')}`);
    expect(assemble(f.root).waiting.filter((w) => w.type === 'choice')).toHaveLength(1);
  });
});
