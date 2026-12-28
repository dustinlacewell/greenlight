import { describe, expect, it } from 'vitest';
import { readVerdictPage } from '../server/read/verdicts.ts';
import { clipAfter } from '../src/film/came.ts';
import { indexOf } from '../src/film-index.ts';
import type { Choice, Entry, State, Waiting } from '../shared/types.ts';

const at = (hour: number, minute = 0) => new Date(2026, 11, 26, hour, minute).getTime();
const block = (extra: string) => `# Verdicts\n\n## A door\n- **the work:** \`a.png\`\n- **words:** "good" (2026-12-26 18:00; typed)\n`
  + `- **verdict:** liked\n- **about:** \n${extra}`;

describe('what came of it, read from the page', () => {
  const came = (line: string) => readVerdictPage('opening', block(line)).items[0].came;
  it('the words and the time', () => {
    expect(came('- **what came of it:** It moves now (see 19:30). (2026-12-26 18:42)\n'))
      .toEqual({ words: 'It moves now (see 19:30).', ts: at(18, 42) });
  });
  it('a line written by hand with no time; no line at all', () => {
    expect(came('- **what came of it:** Done.\n')).toEqual({ words: 'Done.', ts: 0 });
    expect(came('')).toBeUndefined();
  });
});

const mine = (id: string, ts: number, more: Partial<Entry> = {}): Entry =>
  ({ id, kind: 'patron', who: 'patron', ts, when: '2026-12-26 18:00', body: id, links: ['door'], file: 'a.png', ...more });
const shown = (file: string, ts: number, link = 'door'): Entry =>
  ({ id: file, kind: 'shown', who: 'director', ts, when: '2026-12-26 19:00', body: '', file, links: [link] });
const index = (entries: Entry[]) => indexOf({ entries, sections: [{ id: 's', name: 'Stone', scenes: [{ id: 'opening', name: 'The opening', shots: [
  { id: 'door', name: 'The door', media: [] }, { id: 'wall', name: 'The wall', media: [] }] }] }] } as unknown as State);

describe('the film that one press opens', () => {
  const to = (e: Entry, entries: Entry[], choices: Choice[] = [], waiting: Waiting[] = []) => clipAfter(e, index(entries), choices, waiting);
  it('the newest film of the same shot shown after their words', () => {
    const all = [shown('old.mp4', at(17)), shown('one.mp4', at(19)), shown('two.mp4', at(20)), shown('still.png', at(21)), shown('other.mp4', at(22), 'wall')];
    expect(to(mine('v', at(18)), all)).toEqual({ file: 'two.mp4' });
    expect(to(mine('v', at(18)), [shown('old.mp4', at(17))])).toBeUndefined();
  });
  it('words about a scene take a film of any of its shots; about the whole film, none', () => {
    expect(to(mine('v', at(18), { links: ['opening'] }), [shown('other.mp4', at(19), 'wall')])).toEqual({ file: 'other.mp4' });
    expect(to(mine('v', at(18), { links: [] }), [shown('other.mp4', at(19))])).toBeUndefined();
  });
  it('a film of a choice that still waits opens the choice', () => {
    const choices = [{ thing: 'door', ts: 0, options: [{ n: 1, note: '', media: { path: 'one.mp4' } }] }] as unknown as Choice[];
    const waiting = [{ type: 'choice', thing: 'door' }] as unknown as Waiting[];
    expect(to(mine('v', at(18)), [shown('one.mp4', at(19))], choices, waiting)).toEqual({ file: 'one.mp4', choice: 'door' });
    expect(to(mine('v', at(18)), [shown('one.mp4', at(19))], choices)).toEqual({ file: 'one.mp4' });
  });
});

