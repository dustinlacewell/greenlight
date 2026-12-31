import { mkdirSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { bestOf, forVisitors } from '../server/departments/best.ts';
import { departmentsAnswer } from '../server/departments/answer.ts';
import { isOf } from '../server/departments/doing.ts';
import { journalOf } from '../server/departments/journal.ts';
import { keeper } from '../server/departments/keep.ts';
import { mentions, places } from '../server/departments/links.ts';
import { chaptersOf } from '../server/departments/research.ts';
import { find, sentence, wordsOf } from '../server/departments/search.ts';
import { thoughts } from '../server/departments/shelves.ts';
import { firstSentence, headOf, saysOfItself } from '../server/departments/words.ts';
import { fixture, PNG } from './fixture.ts';

describe('the names', () => {
  it('takes a title from the heading, and never the file name where there is one', () => {
    expect(headOf('---\nwhat: how it calls\n---\n# The *great* `crane`\n\nIt sings.', 'studio/knowledge/sea/a/x.md')).toEqual({ title: 'The great crane', what: 'how it calls', text: 'It sings.' });
    expect(headOf('## Small beginning\n\nText.', 'a/b.md').title).toBe('Small beginning');
    expect(headOf('Text first.\n\n## Later\n', 'a/far-away.md').title).toBe('Far away');
    expect(headOf('```\n# a remark in a program\n```\n', 'a/one-thing.md').title).toBe('One thing');
    expect(headOf('# B judges A', 'studio/knowledge/sea/b-against-a.md').title).toBe('B judges A');
  });
  it('says of a program what it says of itself', () => {
    expect(saysOfItself('#!/usr/bin/env python\n"""Counts the lamps of a picture. Use: lamps.py x.png"""\nimport os')).toMatch(/^Counts the lamps/);
    expect(saysOfItself('import os\n')).toBe('');
  });
  it('gives a sentence that says something', () => {
    expect(firstSentence('Yes. It was in 1942. Then more.')).toBe('Yes. It was in 1942.');
  });
});

describe('best finds', () => {
  const text = '1. **The floor that comes up.** In 1942 sonar found a false floor that rose at dusk. *For: sound.* (`midwater/walls`)\n2. **Our shader = 2 px** (light/x): sample at 40 Hz. For: renderer.\n';
  it('reads the name, the words and the place, without the notes for the crew', () => {
    expect(bestOf(text)[0]).toEqual({ name: 'The floor that comes up', rest: 'In 1942 sonar found a false floor that rose at dusk.', at: 'midwater/walls' });
    expect(bestOf(text)[1].at).toBe('light/x');
  });
  it('puts first what a visitor understands', () => { expect(forVisitors([bestOf(text).reverse()], 1)[0].name).toBe('The floor that comes up'); });
});

describe('the journal', () => {
  it('finds its chapters by their names', () => {
    const j = journalOf('# J\n\n## 1. What we are after\nLight.\n\n## 4. The next rung: steer by ear\nSo.\n- [x] asked\n\n## 5. The argument: store or aim?\nBoth.\n\n## 6. The last five\n- **One:** a.\n- **Two:** b.\n');
    expect(j).toEqual({ next: 'Steer by ear', argument: '**Store or aim?**\n\nBoth.' });
    expect(journalOf('## 4. The next rung\n**Ripples upon waves.** A skin.').next).toBe('Ripples upon waves');
    expect(journalOf('nothing')).toEqual({});
  });
});

describe('whose a talk is', () => {
  const light = { id: 'light-and-air', was: ['weather'] };
  it('reads it in the title', () => {
    for (const title of ['Jetty room: Light and Air', 'Light: journal, argument, exam', 'Handbooks: light and air, tower']) expect(isOf(title, light), title).toBe(true);
    expect(isOf('The lamp dance', light)).toBe(false);
    expect(isOf('Ever-playing music: Sound and Science\'s ideas', { id: 'science', was: [] })).toBe(true);
    expect(isOf('Jetty room: weather and sound', light)).toBe(true);
  });
});

describe('links', () => {
  it('sees links, paths in signs and paths in brackets, and leaves the rest', () => {
    expect(mentions('[a](../x.md) `techniques/y` (garden/skin/z) `a = b / c;` https://x.org/a `word`')).toEqual(['../x.md', 'techniques/y', 'garden/skin/z']);
  });
  it('never looks outside the film', () => {
    for (const said of ['../../../../secret', '/etc/passwd', 'C:/x']) expect(places(said, 'studio/knowledge/a/b/c.md').every((p) => !p.startsWith('..') && !p.startsWith('/') && !p.includes(':'))).toBe(true);
  });
});

describe('search', () => {
  const leaf = (title: string, text: string) => ({ path: `${title}.md`, title, low: `${title}\n${text}`.toLowerCase(), mtime: 1 });
  it('wants every word at the beginning of a word, one or many of a thing', () => {
    expect(wordsOf('Cranes, glass')).toEqual(['crane', 'glass']);
    const all = [leaf('Sea', 'a crane sings'), leaf('The crane', 'large'), leaf('Norwhale', 'x')];
    expect(find(all, ['crane']).map((l) => l.title)).toEqual(['The crane', 'Sea']);
    expect(find(all, ['crane', 'sing']).map((l) => l.title)).toEqual(['Sea']);
    expect(find(all, [])).toEqual([]);
  });
  it('gives the sentence that was found', () => {
    expect(sentence('## Size\nIt is large. The **crane** sings at night over a whole sea. End.', ['crane'])).toBe('The crane sings at night over a whole sea.');
    expect(sentence(`${'word '.repeat(80)}crane ${'more '.repeat(80)}`, ['crane'])).toMatch(/^….*crane.*…$/);
  });
});

describe('shelves', () => {
  it('lays the chapters of both researchers together', () => {
    const page = (path: string) => ({ path: `studio/knowledge/sea/${path}.md`, title: path });
    expect(chaptersOf([page('a/floor/x'), page('b/floor/y'), page('b/loose')]).map((c) => [c.name, c.pages.length])).toEqual([['Floor', 2], ['Across the field', 1]]);
  });
  it('gives each thought one place, the journal first', () => {
    const page = (path: string) => ({ path: `h/${path}.md`, title: path });
    expect(thoughts(['finds', 'journal', 'kills/a', 'open/argument/b', 'open/q', 'handbook/no', 'work'].map(page), 'h').map((s) => s.pages.map((p) => p.title)))
      .toEqual([['journal', 'finds'], ['open/argument/b'], ['kills/a'], ['open/q']]);
  });
});

describe('what is kept', () => {
  it('waits once, then answers at once and reads anew behind the back', async () => {
    let now = 0, reads = 0;
    const keep = keeper<number>(10, 9, () => now);
    const ask = () => keep('a', async () => ++reads);
    expect(await Promise.all([ask(), ask()])).toEqual([1, 1]);
    now = 20;
    expect(await ask()).toBe(1);
    await new Promise((r) => setTimeout(r));
    expect(await ask()).toBe(2);
  });
});

describe('the doors', () => {
  const f = fixture();
  afterAll(f.remove);
  f.put('studio/departments/sound/department.md', '---\nwhat: x\n---\n# Sound\n\n**Its question:** What does it do?\n\n**Owns:** noise.\n\n**Hands over:** a track.\n\n**Digs in:**\n- `knowledge/sea`\n');
  f.put('studio/departments/sound/work.md', '# Work\n\n- stock/sound | bells\n');
  f.put('studio/departments/sound/techniques/how-to-ring.md', '# Ring a bell\n\nSee `studio/knowledge/sea/a/deep/cranes`.');
  f.put('studio/departments/sound/program.py', 'secret = 1');
  f.put('studio/stock/sound/bell/card.md', '---\nwhat: a bell\n---\n# Bell\n\nIt rings.');
  f.put('studio/stock/sound/bell/proof.png', PNG);
  f.put('studio/knowledge/sea/a/deep/cranes.md', '# Cranes\n\nA crane sings at night.');
  f.put('studio/knowledge/sea/a-best.md', '1. **A song.** In 1970 people heard cranes sing. (deep/cranes)\n');
  f.put('studio/areas/opening/the-need.md', '# Not here');
  f.put('studio/departments/light/department.md', '# Light\n');
  f.put('studio/areas/opening/wall/talk.md', '# The wall\n\n**21:10 sound:** The low note must come before the wall is seen.\n\n**21:12 light:** The lamp is late.\n\n**21:14 sound:** Yes.\n');
  f.put('outside.md', '# Outside');
  const ask = async (path: string) => {
    const part = await departmentsAnswer(f.root, new URL(`http://x/api/departments${path}`));
    return part && JSON.parse(part.body);
  };
  const page = (path: string) => ask(`/page?path=${encodeURIComponent(path)}`);

  it('sends the list, a department, each of its parts and a field', async () => {
    expect((await ask('')).rows.map((r: { name: string }) => r.name)).toContain('Sound');
    expect(await ask('/sound')).toMatchObject({ question: 'What does it do?', counts: { techniques: 1, research: 2, tools: 1 }, fields: [{ name: 'Sea' }] });
    for (const part of ['research', 'handbook', 'techniques', 'masters', 'thinking', 'tools', 'work', 'talks']) expect(await ask(`/sound/${part}`), part).toBeDefined();
    expect((await ask('/sound/tools')).shelves[0].tools[0]).toMatchObject({ name: 'Bell', what: 'A bell', picture: { path: 'studio/stock/sound/bell/proof.png' } });
    expect((await ask('/research/sea')).finds[0]).toMatchObject({ name: 'A song', path: 'studio/knowledge/sea/a/deep/cranes.md' });
  });
  it('knows a department by the face and the cover it was given', async () => {
    f.put('studio/departments/drums/department.md', '# Drums\n');
    f.put('studio/departments/drums/face.png', PNG);
    f.put('studio/departments/drums/cover.png', PNG);
    expect(await ask('/drums')).toMatchObject({ face: { path: 'studio/departments/drums/face.png' }, best: { path: 'studio/departments/drums/cover.png' } });
    expect(await ask('/sound')).not.toHaveProperty('face');
  });
  it('says what it says to the others, in its own words; the orders stand apart', async () => {
    const talks = await ask('/sound/talks');
    expect(talks.says).toHaveLength(1);
    expect(talks.says[0]).toMatchObject({ others: ['Light'], count: 2, said: [{ text: 'The low note must come before the wall is seen.' }] });
    expect(talks.orders).toEqual([]);
  });
  it('sends with its thinking what it can\'t do yet, what it tries next and its open argument', async () => {
    expect(await ask('/sound/thinking')).toMatchObject({ journal: false, lacks: [] });
    const journal = (argument: string) => f.put('studio/departments/horn/journal.md', `# J\n\n## 3. What we can't do yet\n1. **Rain.** It hisses.\n\n## 4. The next rung: a wet roof\nSo.\n\n## 5. The argument: near or far?\n${argument}\n`);
    f.put('studio/departments/horn/department.md', '# Horn\n');
    journal('**Near.** One hears the drop.\n\n**Far.** One hears the roof.');
    expect(await ask('/horn/thinking')).toMatchObject({ journal: true, lacks: [{ name: 'Rain', says: 'It hisses.' }], rung: 'A wet roof', quarrel: { question: 'Near or far?', sides: [{ name: 'Near' }, { name: 'Far' }] } });
    expect((await ask('/horn')).doing).toEqual({ kind: 'next', says: 'A wet roof' });
  });
  it('sends a page with the titles of what it names', async () => {
    const got = await page('studio/departments/sound/techniques/how-to-ring.md');
    expect(got).toMatchObject({ title: 'Ring a bell', links: { 'studio/knowledge/sea/a/deep/cranes': { title: 'Cranes', kind: 'page' } } });
  });
  it('sends with a page of the craft all it is gone through with, what can be looked at first', async () => {
    const at = 'studio/departments/light/';
    f.put(`${at}techniques/a-plain-one.md`, '# A plain one\n');
    f.put(`${at}techniques/lamps/one-lamp.md`, '# One lamp\n\nSee `studio/stock/light/lamp/proof.png`.');
    f.put(`${at}techniques/z-last.md`, '# Last\n');
    f.put(`${at}handbook/alone.md`, '# Alone\n');
    f.put(`${at}work.md`, '# Work\n\n- stock/light | lamps\n');
    f.put('studio/stock/light/lamp/card.md', '# Lamp\n');
    f.put('studio/stock/light/lamp/proof.png', PNG);
    f.put('studio/stock/light/bare/card.md', '# Bare\n');
    const among = async (path: string, of = '') => (await ask(`/page?path=${encodeURIComponent(path)}${of}`)).among;
    const names = (a: { shelves: { pages: { title: string }[] }[] }) => a.shelves.flatMap((s) => s.pages.map((p) => p.title));
    const techniques = await among(`${at}techniques/z-last.md`);
    expect(techniques.name).toBe('Techniques');
    expect(names(techniques).sort()).toEqual(['A plain one', 'Last', 'One lamp']);
    expect(names((await ask('/light/techniques')))).toEqual(names(techniques));
    expect(await among(`${at}handbook/alone.md`)).toBeUndefined();
    expect(names(await among('studio/stock/light/lamp/card.md', '&of=light'))).toEqual(['Lamp', 'Bare']);
    expect(await among('studio/stock/light/lamp/card.md')).toBeUndefined();
  });
  it('finds words in the own pages and in the research', async () => {
    const got = await ask('/search?q=crane&in=sound');
    expect(got.research[0]).toMatchObject({ title: 'Cranes', place: 'Sea · Deep', found: 'A crane sings at night.' });
    expect(got.own[0].title).toBe('Ring a bell');
  });
  it('gives nothing to a crooked path', async () => {
    const crooked = ['outside.md', '../outside.md', 'studio/knowledge/../outside.md', 'studio/knowledge/..\\outside.md', 'studio/knowledge/sea/../../outside.md', 'studio/areas/opening/the-need.md', 'studio/vision/notes.md',
      'studio/departments/sound/program.py', 'studio/departments/sound/program.py\0.md', join(f.root, 'outside.md'), 'studio/departments', '', 'studio/knowledge/%2e%2e/outside.md', 'file:///outside.md'];
    for (const path of crooked) expect(await page(path), path).toBeUndefined();
    for (const path of ['/%2e%2e%2f%2e%2e', '/sound/constructor', '/sound/__proto__', '/research/..%2f..', '/%zz', '/sound/techniques/x', '/nobody']) expect(await ask(path), path).toBeUndefined();
  });
  it('does not follow a link that leads out', async () => {
    mkdirSync(join(f.root, 'hidden'));
    f.put('hidden/secret.md', '# Secret');
    try { symlinkSync(join(f.root, 'hidden'), join(f.root, 'studio/knowledge/sea/way-out'), 'junction'); } catch { return; }
    expect(await page('studio/knowledge/sea/way-out/secret.md')).toBeUndefined();
  });
});
