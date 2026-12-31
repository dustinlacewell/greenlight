/** What a department is prepared with: the owner's words whole, the rest picked, and nothing that a model made up. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { briefing, checked, question, sections } from '../server/deliver/briefing.ts';
import { preparer } from '../server/deliver/prepare.ts';
import { mentions, names } from '../server/deliver/happenings.ts';
import { studio } from './command/studio.ts';

const HANDOVER = `Low tide: read this.

===== THE VISION: the-work =====
A harbour at night.

===== WHAT THE OWNER SAID HERE, NEWEST FIRST =====
- "The rope should be heavier."

===== NOTES OF THE OWNER ON harbour AND THE WHOLE FILM =====
- something about the lighthouse

===== YOUR DEPARTMENT: sound =====
Its question: what is heard?

===== MATERIALS OF sound =====
- studio/departments/sound/handbook/ropes.md:3 how a rope creaks

===== BEFORE YOU HAND IN =====
1. Say what you want
`;

it('the owner\'s words on this place and the department stand whole and are not asked about; the rest is asked', () => {
  const asked = question({ department: 'sound', place: 'harbour/rope', words: 'A rope', handover: HANDOVER, found: 'studio/stock/sound/creak' });
  expect(sections(HANDOVER)).toHaveLength(6);
  for (const it of ['heavier', 'what is heard', 'Say what you want']) expect(asked).not.toContain(it);
  for (const it of ['A harbour at night', 'ropes.md:3', 'the lighthouse', 'sound/creak']) expect(asked).toContain(it);
  const page = briefing({ handover: HANDOVER, picked: '## Open first\n- PICKED', file: 'cache/rope.txt' });
  for (const it of ['The rope should be heavier.', 'what is heard', 'PICKED', 'cache/rope.txt']) expect(page).toContain(it);
  expect(page).not.toContain('ropes.md');
  expect(briefing({ handover: HANDOVER, file: 'x' })).toContain('ropes.md:3');
});

it('a path nobody handed in is dropped', () => {
  expect(checked('## Open first\n- studio/a/rope.md:3 the rope\n- `studio/a/made-up.md:9` more\n- Quiet and/or low', 'studio/a/rope.md:3')).toBe('## Open first\n- studio/a/rope.md:3 the rope\n- Quiet and/or low');
});

it('the search is asked once for all; where the model or `begin` fails there is a page all the same', async () => {
  const { root } = studio();
  const typed: string[] = [];
  const tools = {
    root, pages: { own: 'cache/greenlight' },
    greenlight: async (...words: string[]) => {
      typed.push(`${words[0]} ${words[1]}`);
      if (words[1] === 'rope-light') throw new Error('no such department');
      if (words[0] === 'begin') { mkdirSync(join(root, 'cache/greenlight/begin'), { recursive: true }); writeFileSync(join(root, `cache/greenlight/begin/${words[1]}.txt`), HANDOVER); }
      return '';
    },
    small: async ({ words }: { words: string }) => { if (words.includes('DEPARTMENT: motion')) throw new Error('no answer'); return { text: 'PICKED', tokens: { read: 5, written: 1 } }; },
  };
  const prepare = preparer(tools);
  const all = await Promise.all(['sound', 'motion', 'light'].map((department) => prepare({ place: 'harbour/rope', words: 'A rope', department, job: `rope-${department}` })));
  expect(typed.filter((t) => t.startsWith('find'))).toHaveLength(1);
  expect(all.map((a) => a.failed)).toEqual([undefined, 'no answer', 'no such department']);
  const page = (n: number) => readFileSync(join(root, all[n].file), 'utf8');
  expect(page(0)).toContain('PICKED');
  expect(page(1)).toContain('ropes.md:3');
  expect(page(2)).toContain('greenlight begin rope-light');
});

it('a name is a call with a colon or a comma where a sentence begins, or with @; for the owner, anywhere', () => {
  for (const words of ['light: more', 'Light, more', 'hey light, more', 'It hangs. Light, can you see it?', 'sound, light: both', 'for @light']) expect(names(words, ['light'])).toBe(true);
  for (const words of ['more light: no', 'Lightning strikes', 'light-house keepers', 'a@lightly', 'The light is low', 'Light falls from the left.', 'It is done. Light more', 'a lighter, light, thing']) expect(names(words, ['light'])).toBe(false);
  for (const words of ['What would light say?', 'light more', 'Ask Light.']) expect(mentions(words, ['light'])).toBe(true);
  for (const words of ['Lightning', 'see harbour/light/a.png', 'light-house', 'a delight']) expect(mentions(words, ['light'])).toBe(false);
});

it('a question of a form that nobody answered is left out', () => {
  const page = briefing({ handover: '===== THE PIECE harbour/rope =====\n**What it is:** A rope.\n\n**What the film needs here:**\n\n**The greatest risk:**\n\nThe talk about it: here\n', file: 'x' });
  expect(page).toContain('**What it is:** A rope.\n\nThe talk about it: here');
});
