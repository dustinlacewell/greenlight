/** Two productions that know each other over a net: `a` and `b`, each with a site of its own. */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { inviteLine, readInvite } from '../../../core/formats/peers.ts';
import { keptFor } from '../../../core/peers/line.ts';
import { ourShelf } from '../../../core/peers/shelf.ts';
import { openProduction } from '../../../core/production.ts';
import { peersDoor } from '../../server/http/peers.ts';
import { peersIn } from '../../server/peers/peers.ts';
import { ask } from '../../server/peers/talk.ts';
import type { Link } from '../../server/peers/transport.ts';
import type { Invited } from '../../shared/peers.ts';
import { studio } from '../command/studio.ts';
import { net } from './net.ts';

const ROPE = 'studio/stock/sound/rope';
const PAGE = '# Rope\n\nThe hawser groans long before it parts.\n';
const MINUTE = 60_000;
const [EVE, NIX] = ['e'.repeat(64), 'f'.repeat(64)];

let home: string;
let ends: (() => void)[] = [];
const told: string[] = [];
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'greenlight-home-'));
  vi.stubEnv('HOME', home); vi.stubEnv('USERPROFILE', home);
  told.length = 0;
  for (const way of ['log', 'error', 'warn'] as const) vi.spyOn(console, way).mockImplementation((...words) => { told.push(words.join(' ')); });
});
afterEach(() => { for (const end of ends.splice(0)) end(); vi.unstubAllEnvs(); vi.restoreAllMocks(); rmSync(home, { recursive: true, force: true }); });

function world() {
  const clock = { now: Date.parse('2026-12-02T16:00:00') };
  const it = net();
  const now = (): Date => new Date(clock.now);
  function house(share: string[] = []) {
    const at = studio({ now });
    at.put('greenlight.json', JSON.stringify({ name: 'High water', patron: 'the owner', share }));
    at.put(`${ROPE}/card.md`, PAGE);
    at.put(`${ROPE}/told.md`, 'It was made for the first-boat.\n');
    const site = () => {
      const peers = peersIn(at.root, { home, begin: it.begin, now, look: async (wanted) => { const p = openProduction(at.root); return ourShelf({ ...p, settings: { ...p.settings, share: [...wanted] } }); } });
      ends.push(peers.seat.end);
      return peers;
    };
    return { ...at, site, peers: site(), settings: () => JSON.parse(at.read('greenlight.json')), kept: () => keptFor(at.root, home) };
  }
  return { net: it, clock, house, later: (ms: number) => { clock.now += ms; } };
}
type House = ReturnType<ReturnType<typeof world>['house']>;
const invite = (from: House, as = 'Next door'): Promise<Invited> => from.peers.do('invite', { as }) as Promise<Invited>;
const join_ = (to: House, line: string, as = 'Harbour') => to.peers.do('join', { line, as }) as Promise<{ name: string }>;
const rowOf = async (of: House, name: string) => (await of.peers.state()).peers.find((peer) => peer.name === name);
const keyOf = (of: House, name: string): string => of.settings().peers[name].slice('iroh:'.length);
const no = async (link: Link, question: object): Promise<string> => ask(link, question, 1e6).then(() => 'yes', (e: Error) => e.message);

/** `a` was invited by `b`, who shares the rope. */
async function met(share = ['stock/sound/rope']) {
  const w = world();
  const [a, b] = [w.house(), w.house(share)];
  await a.peers.seat.step(); await b.peers.seat.step();
  const { line, id } = await invite(b);
  expect(await join_(a, line)).toEqual({ name: 'next-door' });
  await expect.poll(() => rowOf(a, 'next-door')).toMatchObject({ here: true });
  const both = async (): Promise<void> => { await a.peers.seat.step(); await b.peers.seat.step(); };
  return { ...w, a, b, line, id, both };
}
const WORDS = 'cache/greenlight/peers/next-door/words/stock/sound/rope/card.md';

it('brings two together by one line, both ways, and each has the pages of the other', async () => {
  const { a, b, id, both } = await met();
  expect(await b.peers.state()).toMatchObject({ joined: { [id]: 'harbour' }, invites: [], name: 'Next door', runs: true });
  await both();
  await expect.poll(() => rowOf(b, 'harbour')).toMatchObject({ here: true, files: 0 });
  expect(await rowOf(a, 'next-door')).toMatchObject({ here: true, files: 1, taken: 0, better: 0 });
  expect(a.read(WORDS)).toBe(PAGE);
  expect(Object.values(a.settings().peers)).toEqual([expect.stringMatching(/^iroh:[0-9a-f]{64}$/)]);
  const own = readFileSync(join(b.kept(), 'own.json'), 'utf8');
  expect(JSON.parse(own).invitations).toEqual([]); // it was used up when the first question came
});

it('lets one key use an invitation, and that one again if our answer was lost', async () => {
  const w = world();
  const [a, b, c] = [w.house(), w.house(), w.house()];
  for (const one of [a, b, c]) await one.peers.seat.step();
  const { line } = await invite(b);
  const { key, password } = readInvite(line);
  const eve = await w.net.connect(EVE, key);
  expect(await no(eve, { ask: 'join', password, name: 'Eve' })).toBe('yes'); // and the answer is lost
  expect(await no(eve, { ask: 'join', password, name: 'Eve' })).toBe('yes');
  await expect(join_(a, line)).rejects.toThrow('This invite is not good any more.');
  expect(b.settings().peers).toEqual({ eve: `iroh:${EVE}` });
  expect(await no(eve, { ask: 'shelf' })).toBe('yes');
  expect(await no(eve, { ask: 'join', password, name: 'Eve' })).toBe('the other one said no');

  const old = await invite(b);
  w.later(24 * 60 * MINUTE + 1);
  await expect(join_(c, old.line)).rejects.toThrow('This invite is not good any more.');
  const taken = await invite(b);
  await b.peers.do('withdraw', { id: taken.id });
  await expect(join_(c, taken.line)).rejects.toThrow('This invite is not good any more.');
  await expect(join_(b, (await invite(b)).line)).rejects.toThrow('your own invite');
  await expect(join_(c, 'hello')).rejects.toThrow('This is no invite.');
  await expect(join_(c, line.slice(0, -4))).rejects.toThrow('not whole');
  await expect(join_(c, inviteLine({ key: NIX, password }))).rejects.toThrow('cannot be reached');
});

it('gives two guests of one name two names, and wants one from us', async () => {
  const w = world();
  const [a, b, c] = [w.house(), w.house(), w.house()];
  for (const one of [a, b, c]) await one.peers.seat.step();
  await expect(b.peers.do('invite', { as: '!!' })).rejects.toThrow('Say how the other one shall see you');
  await join_(a, (await invite(b)).line, 'Zoë’s Harbour');
  await join_(c, (await invite(b)).line, 'zoe s harbour');
  expect(Object.keys(b.settings().peers)).toEqual(['zoe-s-harbour', 'zoe-s-harbour-2']);
});

it('says the same no to a stranger, whatever is asked, and lets nobody guess on and on', async () => {
  const { net: it, a, b } = await met();
  const { password } = readInvite((await invite(b)).line);
  const eve = await it.connect(EVE, keyOf(a, 'next-door'));
  const [{ mark }] = ourShelf(openProduction(b.root)).shelf.files;
  it.heard.length = 0;
  const answers: string[] = [];
  for (const question of [{ ask: 'shelf' }, { ask: 'file', mark }, { ask: 'join', password: 'x'.repeat(32), name: 'Eve' }, { ask: 'join' }, { ask: 'peers' }, {}]) {
    expect(await no(eve, question)).toBe('the other one said no');
    answers.push(it.heard.at(-1)!.toString());
  }
  expect(new Set(answers)).toEqual(new Set(['{"no":"no"}\n']));
  for (let k = 0; k < 10; k++) await no(eve, { ask: 'join', password: String(k), name: 'Eve' });
  expect(await no(eve, { ask: 'join', password, name: 'Eve' })).toBe('the other one said no'); // the right one, but too many were tried
  expect(Object.keys(b.settings().peers)).toEqual(['harbour']);
});

it('shares nothing before it is said, and never what is held back, even by its true mark', async () => {
  const { net: it, a, b, both } = await met([]);
  const link = await it.connect(keyOf(b, 'harbour'), keyOf(a, 'next-door'));
  const marks = (share: string[]) => { const p = openProduction(b.root); return ourShelf({ ...p, settings: { ...p.settings, share } }).shelf.files; };
  const [{ mark }] = marks(['stock/sound/rope']);
  expect(await rowOf(a, 'next-door')).toMatchObject({ files: 0 });
  expect(await no(link, { ask: 'file', mark })).toBe('the other one said no');

  const choice = await b.peers.do('choice', {}) as { share: string[]; options: { path: string; files: number }[] };
  expect(choice.share).toEqual(['light', 'motion', 'production', 'sound'].map((name) => `departments/${name}`));
  expect(choice.options).toContainEqual({ path: 'stock/sound', kind: 'stock', files: expect.any(Number) });
  expect(b.settings().share).toEqual([]);
  expect(await b.peers.do('choice', { share: ['stock/sound'] })).toMatchObject({ held: [{ path: `${ROPE}/told.md`, why: expect.stringContaining('first-boat') }] });
  await expect(b.peers.do('share', { share: ['../private'] })).rejects.toThrow('not there any more');
  expect(await b.peers.do('read', { path: `${ROPE}/card.md` })).toEqual({ text: PAGE });
  await expect(b.peers.do('read', { path: 'greenlight.json' })).rejects.toThrow('could be shared');
  await expect(b.peers.do('read', { path: 'studio/stock/../../greenlight.json' })).rejects.toThrow('could be shared');

  await b.peers.do('share', { share: ['stock/sound'] });
  expect(await no(link, { ask: 'file', mark })).toBe('yes');
  const { markOfWords } = await import('../../../core/store/files.ts');
  expect(await no(link, { ask: 'file', mark: markOfWords(join(b.root, ROPE, 'told.md')) })).toBe('the other one said no');
  await b.peers.do('share', { share: [] });
  expect(await no(link, { ask: 'file', mark })).toBe('the other one said no');
  await both();
});

it('lets a peer see within seconds what is shared from now on, and what is not any more', async () => {
  const { a, b, both, later } = await met([]);
  await both();
  await expect.poll(() => rowOf(a, 'next-door')).toMatchObject({ files: 0 });
  await b.peers.do('share', { share: ['stock/sound'] });
  later(11_000);
  await expect.poll(async () => { await both(); return rowOf(a, 'next-door'); }).toMatchObject({ here: true, files: 3 });
  await b.peers.do('share', { share: [] });
  later(11_000);
  await expect.poll(async () => { await both(); return rowOf(a, 'next-door'); }).toMatchObject({ here: true, files: 0 });
});

it('tells neither our key nor a password to anybody', async () => {
  const { a, b, line, net: it, both } = await met();
  const second = await invite(b);
  const secrets = [readFileSync(join(b.kept(), 'key'), 'utf8').trim(), readInvite(line).password, readInvite(second.line).password];
  const said: string[] = [];
  const door = peersDoor(b.peers);
  const server = createServer((req, res) => void door.handle(req, res, new URL(req.url!, 'http://site'), { home: true, password: false, login: false }));
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  ends.push(() => server.close());
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/peers/`;
  const { token } = await (await fetch(`${url}state`)).json() as { token: string };
  const post = async (what: string, body: object, headers: Record<string, string> = { 'x-greenlight-token': token }) => {
    const answer = await fetch(url + what, { method: 'POST', headers, body: JSON.stringify(body) });
    said.push(await answer.text());
    return answer.status;
  };
  expect(await post('invite', { as: 'x' }, {})).toBe(403);
  for (const [what, given] of [['state', {}], ['live', {}], ['key', {}], ['join', { line: second.line }], ['join', { line: line.slice(0, -3) }], ['withdraw', { id: 'nobody' }], ['peer', { name: 'harbour' }], ['read', { path: join(b.kept(), 'key') }], ['choice', {}]] as const) await post(what, given);
  said.push(await (await fetch(`${url}state`)).text(), JSON.stringify(await a.peers.state()), JSON.stringify(b.settings()), readFileSync(join(b.kept(), 'own.json'), 'utf8'));
  writeFileSync(join(b.kept(), 'key'), `${secrets[0]}00`);
  b.peers.seat.end();
  const again = b.site();
  await again.seat.step();
  said.push(JSON.stringify(await again.state()), (await again.do('invite', { as: 'x' }).then(String, String)), ...told);
  expect(said.join()).toContain('cannot be read');
  for (const secret of secrets) expect(said.join('\n')).not.toContain(secret);
  const overNet = Buffer.concat(it.heard).toString();
  expect(overNet).not.toContain(secrets[0]);
  await a.peers.seat.step();
  void both;
});

it('cuts off an answer that is too long, or has no end, or lies about itself', async () => {
  const w = world();
  const a = w.house();
  a.put('greenlight.json', JSON.stringify({ peers: { 'next-door': `iroh:${NIX}` } }));
  const answers = [
    async function* () { yield '{"size":900000000}\n'; },
    async function* () { for (;;) yield 'x'.repeat(1000); },
    async function* () { yield '{"size":2}\n'; for (;;) yield 'x'.repeat(1000); },
    async function* () { yield '{"size":2}\n{}'; },
    async function* () { yield '{"size":200}\n{}'; },
  ];
  const words: string[] = [];
  for (const answer of answers) {
    w.net.answerFor(NIX, (link) => void (async () => {
      for (;;) {
        const stream = await link.accept();
        if (!stream) return;
        try { for await (const piece of answer()) { await stream.write(Buffer.from(piece)); await new Promise(setImmediate); } await stream.finish(); } catch { /* cut off */ }
      }
    })());
    await a.peers.seat.step();
    await expect.poll(async () => (await rowOf(a, 'next-door'))?.words).toBeTruthy();
    words.push((await rowOf(a, 'next-door'))!.words!);
    w.later(20 * MINUTE);
  }
  expect(words[0]).toContain('longer than it may be');
  expect(words[1]).toContain('too long');
  expect(words[2]).toContain('no list of files');
  expect(words[3]).toContain('no list `files`');
  expect(words[4]).toBe("Next door's Greenlight is not running. It connects by itself when it is.");
  expect(words.join()).not.toContain('raw words');
  expect(existsSync(join(a.root, 'cache/greenlight/peers/next-door'))).toBe(false);
});

it('finds one that comes back with the same key, and brings what was missed', async () => {
  const { a, b, later, both } = await met();
  b.peers.seat.end();
  await expect.poll(() => rowOf(a, 'next-door')).toMatchObject({ here: false, trouble: 'away' });
  const { out } = await a.call('peer');
  expect(out).toContain("The peer next-door does not answer: Next door's Greenlight is not running. It connects by itself when it is.");
  b.put(`${ROPE}/card.md`, `${PAGE}better\n`);
  expect(a.read(WORDS)).toBe(PAGE);
  const again = b.site();
  await again.seat.step(); // it asks us at once, and so we ask it
  await expect.poll(async () => { await a.peers.seat.step(); return a.read(WORDS); }).toBe(`${PAGE}better\n`);
  expect(await rowOf(a, 'next-door')).toMatchObject({ here: true });
  later(MINUTE);
  await both();
});

it('begins again at the page where it broke off', async () => {
  const { a, b, net: it, later } = await met();
  for (let k = 0; k < 6; k++) b.put(`${ROPE}/page-${k}.md`, `# Page ${k}\n${'word '.repeat(200)}\n`);
  const [first] = ourShelf(openProduction(b.root)).shelf.files.filter(({ path }) => path.endsWith('page-0.md'));
  // One page came before the way broke.
  a.put(`cache/greenlight/peers/next-door/came/${first.mark}`, b.read(`${ROPE}/page-0.md`));
  it.heard.length = 0;
  later(6 * MINUTE);
  await a.peers.seat.step();
  await expect.poll(() => rowOf(a, 'next-door')).toMatchObject({ files: 7 });
  const asked = it.heard.map(String).filter((said) => said.includes('"ask":"file"')).join();
  expect(asked.match(/"ask"/g)).toHaveLength(5);
  expect(asked).not.toContain(first.mark);
  expect(existsSync(join(a.root, 'cache/greenlight/peers/next-door/came'))).toBe(false);
});

it('gives a removed peer nothing, and says so there', async () => {
  const { a, b, later } = await met();
  await b.peers.do('remove', { name: 'harbour' });
  await invite(b); // somebody else is awaited, so it still answers
  later(6 * MINUTE);
  await b.peers.seat.step();
  await a.peers.seat.step();
  await expect.poll(async () => { later(6 * MINUTE); await a.peers.seat.step(); return (await rowOf(a, 'next-door'))?.words; }).toBe("Next door's Greenlight does not know this one any more. Ask for a new invite.");
  expect(b.settings().peers).toEqual({});
});

it('is held by one site of a production at a time, and the other takes over', async () => {
  const { a, b, net: it } = await met();
  const second = b.site();
  await second.seat.step();
  expect([b.peers.seat.holds(), second.seat.holds()]).toEqual([true, false]);
  expect(await second.state()).toMatchObject({ runs: true, peers: [{ name: 'harbour' }] }); // over the line of the first
  const key = keyOf(a, 'next-door');
  b.peers.seat.end();
  expect(it.isUp(key)).toBe(false);
  expect(await second.state()).toMatchObject({ runs: false });
  await second.seat.step();
  expect([second.seat.holds(), it.isUp(key)]).toEqual([true, true]);
  second.seat.end();
  writeFileSync(join(b.kept(), 'seat.lock'), '999999999 fallen'); // its program fell a second ago
  const third = b.site();
  await third.seat.step();
  expect(third.seat.holds()).toBe(true);
});

it('serves the command: invite, join, the shelf, a thing taken, its news and its words', async () => {
  const w = world();
  const [a, b] = [w.house(), w.house(['stock/sound/rope'])];
  expect((await a.call('peer', 'invite', '--as', 'x')).err).toContain('does not run for this production');
  await a.peers.seat.step(); await b.peers.seat.step();
  const line = /greenlight-peer:\S+/.exec((await b.call('peer', 'invite', '--as', 'next-door')).out)![0];
  expect(await a.call('peer', 'join', line, '--as', 'harbour')).toMatchObject({ code: 0, out: expect.stringContaining('next-door is a peer now') });
  b.put(`${ROPE}/rope.py`, 'strands = 3\n');
  w.later(3 * MINUTE);
  expect((await a.call('peer')).out).toContain('next-door  over the network\n  shares: stock/sound/rope');
  expect((await a.call('find', 'hawser')).out).toContain('FROM THE PEER next-door');
  const took = await a.call('peer', 'take', 'next-door', 'stock/sound/rope');
  expect(took).toMatchObject({ out: expect.stringContaining('read these programs') });
  expect(a.read(`${ROPE}/rope.py`)).toBe('strands = 3\n');
  expect(readdirSync(join(a.root, 'cache/greenlight/peers/next-door/fetched'))).toEqual([]);
  b.put(`${ROPE}/rope.py`, 'strands = 4\n');
  w.later(6 * MINUTE);
  await a.peers.seat.step();
  await expect.poll(() => rowOf(a, 'next-door')).toMatchObject({ taken: 1, better: 1 });
  a.peers.seat.end();
  w.later(2 * 60 * MINUTE);
  const { out } = await a.call('find', 'hawser');
  expect(out).toContain('FROM THE PEER next-door'); // what we have of its words stays
  expect(out).toContain("does not answer: Greenlight's site does not run for this production");
});

it('touches no net while there is nobody, and says so where the library is missing', async () => {
  const w = world();
  const a = w.house();
  await a.peers.seat.step();
  expect(existsSync(join(a.kept(), 'key'))).toBe(false);
  expect(await a.peers.state()).toMatchObject({ runs: true, peers: [], share: { on: [], files: 0, held: 0 } });
  const { Missing } = await import('../../server/peers/transport.ts');
  const b = w.house();
  const bare = peersIn(b.root, { home, begin: async () => { throw new Missing(); } });
  ends.push(bare.seat.end);
  await bare.seat.step();
  await expect(bare.do('invite', { as: 'x' })).rejects.toThrow('Run pnpm install in its folder site');
  expect(await bare.state()).toMatchObject({ trouble: expect.stringContaining('pnpm install') });
});
