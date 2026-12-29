/** What the patron does on the other pages reaches the director once, while the settings say so. */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { hears, keepHearing, type Watched } from '../server/director/hears.ts';
import { wayTo } from '../server/director/start.ts';
import { fixture } from './fixture.ts';

const soon = <T,>(what: () => T) => vi.waitFor(what, { timeout: 3000 });
let f: ReturnType<typeof fixture>;
let end = () => {};
beforeEach(() => { f = fixture(); });
afterEach(() => { end(); f.remove(); vi.restoreAllMocks(); });
const settings = (on: unknown) => writeFileSync(join(f.root, 'greenlight.json'), JSON.stringify({ director: { hears: on } }));

/** Answers each look with the next of these, then with silence. */
function listening(...answers: (Watched | Error)[]) {
  const [said, looks]: [string[], number[]] = [[], []];
  end = keepHearing({ root: f.root, tell: (w) => said.push(w), rest: 5, watch: async () => {
    looks.push(1);
    const next = answers.shift();
    if (next instanceof Error) throw next;
    await new Promise((r) => setTimeout(r, 5));
    return next ?? { code: 1, words: 'Nothing new.' };
  } });
  return { said, looks };
}

it('is on only where the settings say so', () => {
  for (const [given, is] of [[true, true], [false, false], ['yes', false], [undefined, false]]) { settings(given); expect([hears(f.root), wayTo(f.root).owed()]).toEqual([is, is]); }
});

it('hands over each thing once, and nothing of an empty look', async () => {
  settings(true);
  const { said, looks } = listening({ code: 1, words: 'Nothing new.' }, { code: 0, words: 'heart: a.mp4\n' }, { code: 0, words: '' });
  await soon(() => expect(looks.length).toBeGreaterThan(5));
  expect(said).toHaveLength(1);
  expect(said[0]).toMatch(/patron did this[\s\S]*\n\nheart: a\.mp4$/);
});

it('goes on after a look that failed, and tells the same trouble once', async () => {
  settings(true);
  const told = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { said } = listening(new Error('no greenlight'), new Error('no greenlight'), { code: 2, words: '' }, { code: 0, words: 'note: hello' });
  await soon(() => expect(said).toHaveLength(1));
  expect(told).toHaveBeenCalledTimes(2);
});

it('does not look while it is switched off, and ends when told', async () => {
  settings(false);
  const { looks } = listening();
  await new Promise((r) => setTimeout(r, 40));
  expect(looks).toHaveLength(0);
  settings(true);
  await soon(() => expect(looks.length).toBeGreaterThan(0));
  end();
  await new Promise((r) => setTimeout(r, 20));
  const until = looks.length;
  await new Promise((r) => setTimeout(r, 40));
  expect(looks).toHaveLength(until);
});
