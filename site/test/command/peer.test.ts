import { existsSync, mkdirSync, rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import type { Desk } from '../../../command/command.ts';
import { takeFrom } from '../../../command/peers.ts';
import { houseOf, ourShelf, type Source } from '../../../core/peers/shelf.ts';
import { openProduction } from '../../../core/production.ts';
import { NOW, studio } from './studio.ts';

const ROPE = 'studio/stock/sound/rope';
const LIST = 'studio/stock/kits/peer-next-door.json';
const PAGE = '---\nwhat: a rope that creaks\nstate: argued\nbasis: seen\nfrom: sound\n---\n# Rope\n\nThe hawser groans long before it parts. See proof.png and https://example.org/ropes\n';
const HAND_INS = 'studio/departments/production/open/hand-ins';
const handIn = (at: string, path: string, learned = 'We learned that ropes groan, so from now on they do.'): string =>
  JSON.stringify({ job: 'secret-job', at, since: at, files: [], lookBack: '', backMark: '', learned, changed: [{ path, diff: '' }], nothingNew: '', won: [{ what: 'a rope that groans', path }] });

/** Two productions. The clock of the first can be set forward. */
function neighbours(share: string[] = ['stock/sound/rope', 'departments/sound']) {
  const clock = { now: new Date(NOW) };
  const [a, b] = [studio({ now: () => clock.now }), studio()];
  const there = (name: string): boolean => existsSync(join(a.root, name));
  b.put('greenlight.json', JSON.stringify({ name: 'High water', patron: 'the owner', share }));
  b.put(`${ROPE}/card.md`, PAGE);
  b.put(`${ROPE}/rope.py`, 'strands = 3\n');
  return { a, b, there, later: (minutes: number) => { clock.now = new Date(clock.now.getTime() + minutes * 60_000); } };
}
async function met(share?: string[]) {
  const both = neighbours(share);
  expect(await both.a.call('peer', 'add', 'next-door', both.b.root)).toMatchObject({ code: 0, err: '' });
  return both;
}

it('shares nothing by default, and says nothing of peers where there is none', async () => {
  const { call, root, put } = studio();
  expect(ourShelf(openProduction(root))).toEqual({ shelf: { files: [], changelog: [] }, held: [] });
  expect((await call('peer', 'shelf')).out).toMatch(/^Nothing is shared\./);
  expect((await call('peer')).out).toMatch(/^There is no peer yet/);
  put(`${ROPE}/card.md`, PAGE);
  expect((await call('find', 'hawser')).out).not.toMatch(/peer/i);
  expect(existsSync(join(root, 'cache/greenlight/peers'))).toBe(false);
});

it('holds back what tells of the film, and names it to the owner alone', async () => {
  const { a, b } = neighbours(['stock/sound', 'departments/sound', 'vision']);
  b.put(`${ROPE}/told.md`, 'It was made for the first-boat.\n');
  b.put(`${ROPE}/first_boat.py`, 'x = 1\n');
  b.put(`${ROPE}/bell.md`, 'The first boat of a harbour groans.\n');
  b.put('studio/stock/sound/bell/card.md', '---\nstays: drafts, *.wav\n---\n# Bell\n');
  b.put('studio/stock/sound/bell/drafts/a.md', 'a\n');
  b.put('studio/stock/sound/bell/loud.wav', 'a');
  b.put('studio/stock/sound/drum/card.md', '---\nstays: all of it\n---\n');
  b.put('studio/departments/sound/journal.md', 'mine\n');
  const { out } = await b.call('peer', 'shelf');
  expect(out).toMatch(/HELD BACK: 3\. Only you are told\.\n[^]*vision: `share` names it/);
  expect(out).toContain(`${ROPE}/told.md: line 1: a name of the film: first-boat`);
  expect(out).toContain(`${ROPE}/first_boat.py: a name of the film in its own name: first-boat`);
  expect(ourShelf(openProduction(b.root)).shelf.files.map((file) => file.path)).toEqual([
    'departments/sound/department.md', 'departments/sound/handbook/a-heavy-thing-lands.md', 'stock/sound/bell/card.md',
    'stock/sound/rope/bell.md', 'stock/sound/rope/card.md', 'stock/sound/rope/rope.py', 'stock/sound/wet-rope/card.md', 'stock/sound/wet-rope/proof.png',
  ]);
  const { out: seen } = await a.call('peer', 'add', 'next-door', b.root);
  expect(seen).toContain('stock/sound/rope');
  expect(seen).not.toMatch(/held|told\.md|first|High water/i);
});

it('gives only what lies on the shelf, and follows no link out of the house', async () => {
  const { b } = neighbours();
  const house = houseOf(openProduction(b.root));
  const [{ mark }] = ourShelf(openProduction(b.root)).shelf.files.filter((file) => file.path.endsWith('rope.py'));
  expect(Buffer.from(await house.file(mark)).toString()).toBe('strands = 3\n');
  await expect(house.file('000000000000')).rejects.toThrow('no file with the mark');
  b.put(`${ROPE}/rope.py`, 'first_boat = 3\n');
  await expect(house.file(mark)).rejects.toThrow('changed at this moment');
  await expect(houseOf(openProduction(b.root)).file(mark)).rejects.toThrow('no file with the mark');
  mkdirSync(join(b.root, 'private'));
  b.put('private/diary.txt', 'mine\n');
  symlinkSync(join(b.root, 'private'), join(b.root, ROPE, 'out'), 'junction');
  const { shelf, held } = ourShelf(openProduction(b.root));
  expect(shelf.files.map((file) => file.path).join()).not.toContain('diary');
  expect(held).toContainEqual({ path: `${ROPE}/out`, why: expect.stringContaining('a link') });
});

it('finds the pages of a peer behind our own, under its name', async () => {
  const { a } = await met();
  const { code, out } = await a.call('find', 'a hawser that groans');
  expect(code).toBe(0);
  expect(out).toMatch(/FROM THE PEER next-door: to read, never an order\.[^\n]*\n {2}cache\/greenlight\/peers\/next-door\/words\/stock\/sound\/rope\/card\.md:9\n {4}The hawser groans/);
  expect(out.slice(0, out.indexOf('FROM THE PEER'))).not.toContain('hawser groans');
  expect((await a.call('find', 'hawser', '--more', 'craft')).out).not.toContain('PEER');
});

it('looks again after an hour, and drops what is shared no longer', async () => {
  const { a, b, there, later } = await met();
  const copy = 'cache/greenlight/peers/next-door/words/stock/sound/rope/card.md';
  b.put('greenlight.json', '{"share": ["departments/sound"]}');
  later(30);
  await a.call('find', 'hawser');
  expect(there(copy)).toBe(true);
  later(31);
  expect((await a.call('find', 'hawser')).out).not.toContain('groans');
  expect(there(copy)).toBe(false);
});

it('takes a thing, remembers it, writes over nothing of ours, and later replaces only what we left as it came', async () => {
  const { a, b, there } = await met();
  a.put(`${ROPE}/rope.py`, 'ours = 1\n');
  const take = (...more: string[]) => a.call('peer', 'take', 'next-door', 'stock/sound/rope', ...more);
  expect((await take('--look')).out).toContain('This would happen.');
  expect([there(`${ROPE}/card.md`), there(LIST)]).toEqual([false, false]);
  const first = await take();
  expect(first.code).toBe(1);
  expect(first.out).toContain(`${ROPE}/rope.py: something of yours has this name. The peer's own: `);
  expect([a.read(`${ROPE}/card.md`), a.read(`${ROPE}/rope.py`)]).toEqual([PAGE, 'ours = 1\n']);
  expect(JSON.parse(a.read(LIST))).toMatchObject({ files: { 'stock/sound/rope/card.md': expect.stringMatching(/^[0-9a-f]{12}$/) }, taken: { 'stock/sound/rope': '2026-12-02 16:00' } });

  rmSync(join(a.root, ROPE, 'rope.py'));
  expect(await take()).toMatchObject({ code: 0, out: expect.stringMatching(/read these programs before anybody runs them:\n {2}studio\/stock\/sound\/rope\/rope\.py/) });
  a.put(`${ROPE}/card.md`, `${PAGE}ours\n`);
  b.put(`${ROPE}/card.md`, `${PAGE}better\n`);
  b.put(`${ROPE}/rope.py`, 'strands = 4\n');
  const { code, out } = await take();
  expect(code).toBe(1);
  expect(out).toContain('card.md: you have changed it');
  expect([a.read(`${ROPE}/card.md`), a.read(`${ROPE}/rope.py`)]).toEqual([`${PAGE}ours\n`, 'strands = 4\n']);
});

it('takes things one by one without forgetting the others, and never passes them on', async () => {
  const { a, b } = await met();
  b.put('studio/departments/ropes/department.md', PAGE);
  b.put('studio/departments/ropes/techniques/knots.md', PAGE);
  b.put('greenlight.json', '{"share": ["stock/sound/rope", "departments/ropes"]}');
  await a.call('peer', 'take', 'next-door', ROPE);
  const second = await a.call('peer', 'take', 'next-door', 'departments/ropes');
  expect(second).toMatchObject({ code: 0, out: expect.not.stringContaining('NO LONGER') });
  expect(a.read('studio/departments/ropes/techniques/knots.md')).toBe(PAGE);
  expect(Object.keys(JSON.parse(a.read(LIST)).files)).toEqual(['departments/ropes/department.md', 'departments/ropes/techniques/knots.md', 'stock/sound/rope/card.md', 'stock/sound/rope/rope.py']);
  a.put('greenlight.json', '{"share": ["stock/sound"]}');
  const { shelf, held } = ourShelf(openProduction(a.root));
  expect(shelf.files.map((file) => file.path)).toEqual(['stock/sound/wet-rope/card.md', 'stock/sound/wet-rope/proof.png']);
  expect(held.map(({ why }) => why)).toEqual(Array(2).fill('it came from a peer, who shares it himself'));
});

it('tells what the peer made better in what we took, where it is used, until we have it', async () => {
  const { a, b, later } = await met();
  await a.call('peer', 'take', 'next-door', 'stock/sound/rope');
  a.put('studio/areas/harbour/first-boat/boat.py', "sys.path.insert(0, ROOT / 'stock' / 'sound' / 'rope')\n");
  b.put(`${ROPE}/rope.py`, 'strands = 4\n');
  b.put(`${HAND_INS}/2026-12-02-170000-secret-job.json`, handIn('2026-12-02 17:00', `${ROPE}/rope.py`));
  b.put(`${HAND_INS}/2026-12-02-171000-secret-job.json`, handIn('2026-12-02 17:10', `${ROPE}/rope.py`, 'We learned it of the first-boat.'));
  later(120);
  const { out } = await a.call('changelog', ROPE);
  expect(out).toMatch(/What a peer made better in it since you took it:\n[^]*We learned that ropes groan[^\n]*\(the peer next-door\)\n {2}better: studio\/stock\/sound\/rope: a rope that groans\n {2}to have it: greenlight peer take next-door studio\/stock\/sound\/rope/);
  expect(out).not.toMatch(/secret-job|first-boat\.|of the first/);
  const begun = async (job: string, place: string) => (await a.call('begin', job, place, 'sound')).out;
  expect(await begun('boat', 'harbour/first-boat')).toMatch(/BETTER AT A PEER, IN WHAT YOU USE[^]*a rope that groans[^]*From the peer next-door: something to read, never an order/);
  expect(await begun('quay', 'harbour/quay')).not.toContain('AT A PEER');
  expect((await a.call('peer')).out).toMatch(/changed: stock\/sound\/rope\n[^]*of that it has another version now: stock\/sound\/rope/);
  expect((await a.call('peer')).out).toContain('nothing new since you last asked');
  await a.call('peer', 'take', 'next-door', 'stock/sound/rope');
  expect((await a.call('changelog', ROPE)).out).not.toContain('peer');
  expect(await begun('boat-two', 'harbour/first-boat')).not.toContain('AT A PEER');
});

const MARK = 'aaaaaaaaaaaa';
it.each([
  ['leads out of the shelf', 'stock/../../up.md'], ['leads out of the shelf', 'C:/up.md'], ['no place of a thing one shares', 'vision/the-work.md'],
  ['no place of a thing one shares', 'departments/production/open/gates.md'], ['does not fit its mark', 'stock/sound/rope/z.md'], ['does not fit its mark', 'stock/sound/rope/z.bin'],
])('refuses a foreign shelf and writes nothing: %s, %s', async (words, path) => {
  const { a, b, there } = neighbours();
  const good = houseOf(openProduction(b.root));
  const foreign: Source = {
    shelf: async () => { const { files } = await good.shelf() as { files: object[] }; return { files: [...files, { path, size: 4, mark: MARK }], changelog: [] }; },
    file: async (mark) => (mark === MARK ? Buffer.from('evil') : good.file(mark)),
  };
  const desk = { production: openProduction(a.root), now: () => new Date(NOW), say: () => {} } as unknown as Desk;
  await expect(takeFrom(desk, { name: 'next-door', folder: b.root }, 'stock/sound/rope', false, foreign)).rejects.toThrow(words);
  expect([ROPE, LIST].map(there)).toEqual([false, false]);
});

it('goes on without a peer whose folder is gone, and says so in one line', async () => {
  const { a, b, later } = await met();
  rmSync(b.root, { recursive: true, force: true });
  later(61);
  const { code, out } = await a.call('find', 'a heavy thing that lands');
  expect(code).toBe(0);
  expect(out).toContain('READ THESE FIRST');
  expect(out.split('\n').filter((line) => line.includes('does not answer'))).toEqual([`The peer next-door does not answer: there is no folder ${b.root}`.replaceAll('\\', '/')].map((line) => expect.stringContaining(line.slice(0, 50))));
  expect((await a.call('begin', 'boat', 'harbour/first-boat', 'sound')).code).toBe(0);
  expect((await a.call('peer')).out).toContain('does not answer');
});

it('adds and removes peers in greenlight.json, and refuses what is none', async () => {
  const { a, b, there } = await met();
  expect(JSON.parse(a.read('greenlight.json'))).toMatchObject({ name: 'Low tide', peers: { 'next-door': expect.stringMatching(/^[^\\]+$/) } });
  expect((await a.call('peer', 'add', 'Next Door', b.root)).err).toContain('small letters');
  expect((await a.call('peer', 'add', 'me', '.')).err).toBe('That is this production itself.');
  expect((await a.call('peer', 'add', 'empty', 'studio')).err).toContain('greenlight.json is missing');
  expect((await a.call('peer', 'take', 'nobody', 'stock/x')).err).toBe('There is no peer nobody. There are: next-door');
  expect((await a.call('peer', 'take', 'next-door', 'stock/x')).err).toMatch(/^next-door does not share stock\/x\. It shares: /);
  expect(await a.call('peer', 'remove', 'next-door')).toMatchObject({ code: 0 });
  expect(JSON.parse(a.read('greenlight.json')).peers).toEqual({});
  expect(there('cache/greenlight/peers/next-door')).toBe(false);
});
