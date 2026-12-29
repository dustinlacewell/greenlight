/** cut.json on the disk and at the door: whole, with its stamp, refused when changed since; and the pieces of a shot. */
import { existsSync, readFileSync, rmSync, utimesSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { context, serve } from '../server/http/app.ts';
import type { Door } from '../server/http/guard.ts';
import { assemble } from '../server/model/assemble.ts';
import { setCut } from '../server/write/cut.ts';
import type { Cut, CutClip } from '../shared/cut.ts';
import { pages } from '../shared/folders.ts';
import { fixture } from './fixture.ts';

const f = fixture();
const at = join(f.root, pages.cut);
const LIES = 'studio/output/opening/quay-gate';
const DOOR = `${LIES}/door.mp4`;
f.put(`${LIES}/trial.mp4`, 'a film nobody was shown');
const door: Door = { port: 0 };
const server = serve(context(f.root), door, join(f.root, 'page'));
beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  door.port = (server.address() as AddressInfo).port;
});
afterAll(() => { server.close(); server.closeAllConnections(); f.remove(); });
beforeEach(() => rmSync(at, { force: true }));

const written = () => JSON.parse(readFileSync(at, 'utf8'));
const clip = (id: string, shot = 'quay-gate', more: Partial<CutClip> = {}): CutClip => ({ id, shot, ...more });
const one = (clips: CutClip[], stands: Cut['stands'] = {}): Cut => ({ sections: [{ id: 'one', name: 'One', clips }], stands });
const send = (cut: Cut, stamp = '') => setCut(f.root, { ...cut, stamp }).stamp;

describe('the file', () => {
  it('is not there at first: the scenes of the list stand, all empty', () =>
    expect(assemble(f.root).cut).toEqual({ sections: [{ id: 'opening', name: 'The opening', clips: [] }], stands: {}, stamp: '' }));
  it('is written whole, and read back with its stamp', () => {
    const cut = one([clip('x', 'second-door'), clip('y', 'quay-gate', { from: 1, to: 2.5 }), clip('z', 'quay-gate', { file: `${LIES}/trial.mp4` })], { 'quay-gate': DOOR });
    const stamp = send(cut);
    expect(written()).toEqual({ version: 2, ...cut });
    expect(assemble(f.root).cut).toEqual({ ...cut, stamp });
  });
  it('is refused when another window or a hand changed it since', () => {
    const stamp = send(one([clip('x')]));
    expect(() => send(one([]))).toThrow('another window');
    f.put(pages.cut, JSON.stringify({ version: 2, ...one([]) }));
    expect(() => send(one([clip('y')]), stamp)).toThrow('another window');
    expect(written().sections[0].clips).toEqual([]);
    send(one([clip('y')]), assemble(f.root).cut.stamp);
    expect(written().sections[0].clips).toEqual([clip('y')]);
  });
  it('takes only shots of the film, films of their own, and as standing only takes that were shown', () => {
    const no = (cut: unknown, why = '') => expect(() => send(cut as Cut)).toThrow(why);
    no(one([clip('x', 'no-such-shot')]), 'no such shot');
    no(one([clip('x', 'second-door', { file: DOOR })]), 'does not belong');
    no(one([clip('x', 'quay-gate', { file: `${LIES}/door.png` })]), 'does not belong');
    no(one([clip('x', 'quay-gate', { file: '../../outside.mp4' })]), 'does not belong');
    no(one([], { 'quay-gate': `${LIES}/trial.mp4` }), 'Only a take');
    no(one([], { 'quay-gate': `${LIES}/door.png` }), 'Only a take');
    no(one([], { 'second-door': DOOR }), 'Only a take');
    expect(existsSync(at)).toBe(false);
  });
  it.each([
    ['two clips of one name', { sections: [...one([clip('x')]).sections, { id: 'two', name: 'Two', clips: [clip('x')] }], stands: {} }],
    ['two sections of one name', { sections: [...one([]).sections, ...one([]).sections], stands: {} }],
    ['a section without a name', { sections: [{ id: 'one', name: ' ', clips: [] }], stands: {} }],
    ['a trim without a length', one([clip('x', 'quay-gate', { from: 2, to: 2 })])],
    ['a trim before the start', one([clip('x', 'quay-gate', { from: -1 })])],
    ['shots in place of clips', { sections: [{ id: 'one', name: 'One', clips: ['quay-gate'] }], stands: {} }],
    ['nothing', {}],
  ])('has a shape: not %s', (_, cut) => {
    expect(() => send(cut as Cut)).toThrow('not an order');
    expect(existsSync(at)).toBe(false);
  });
  it('keeps a shot, a film and a take that vanished', () => {
    const was = [clip('x', 'gone'), clip('y', 'quay-gate', { file: 'gone.mp4' })];
    f.put(pages.cut, JSON.stringify({ version: 2, ...one(was, { gone: 'gone.mp4' }) }));
    const next = one([was[0], clip('new', 'second-door'), was[1]], { gone: 'gone.mp4' });
    send(next, assemble(f.root).cut.stamp);
    expect(written()).toEqual({ version: 2, ...next });
  });
  it.each(['{"version": 2, "sections": [', '{"scenes": {"opening": []}}'])('that can\'t be read is told and never written over: %s', (text) => {
    f.put(pages.cut, text);
    const state = assemble(f.root);
    expect([state.cut.sections.length, state.unread.some((w) => w.includes('cut.json'))]).toEqual([1, true]);
    expect(() => send(one([]), state.cut.stamp)).toThrow('broken');
    expect(readFileSync(at, 'utf8')).toBe(text);
  });
  it('goes through the door of the site, and a refusal says why', async () => {
    const here = `http://127.0.0.1:${door.port}`;
    const post = (body: unknown) => fetch(`${here}/api/cut`, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', origin: here } });
    const { stamp } = await (await post({ ...one([clip('x')]), stamp: '' })).json();
    expect((await (await fetch(`${here}/api/state`)).json()).cut).toEqual({ ...one([clip('x')]), stamp });
    const late = await post({ ...one([]), stamp: '' });
    expect([late.status, await late.text()]).toEqual([400, expect.stringContaining('another window')]);
  });
});

it('a film that lies in the owner\'s film is told, however many newer ones there are', () => {
  const g = fixture();
  for (let i = 0; i < 170; i++) g.put(`${LIES}/try-${i}.mp4`, 'film');
  g.put(`${LIES}/first.mp4`, 'film');
  utimesSync(join(g.root, LIES, 'first.mp4'), 1, 1);
  const told = () => assemble(g.root).sections[0].scenes[0].shots[0].media.some((m) => m.path === `${LIES}/first.mp4`);
  expect(told()).toBe(false);
  setCut(g.root, { ...one([clip('x', 'quay-gate', { file: `${LIES}/first.mp4` })]), stamp: '' });
  expect(told()).toBe(true);
  g.remove();
});

it('a shot in the list of shots may have pieces, and a clip may be one of them', () => {
  const g = fixture();
  g.put('studio/output/fog/drift.mp4', 'film');
  g.put(pages.timeline, JSON.stringify({ sections: [{ id: 's', name: 'S', scenes: [{ id: 'c', name: 'C', shots: [
    { id: 'a', name: 'A', pieces: [{ name: 'The fog', where: 'studio/output/fog' }, { name: 'Nothing yet', where: ['studio/output/none'] }, { where: 'x' }] }] }] }] }));
  const [a] = assemble(g.root).sections[0].scenes[0].shots;
  expect(a.pieces?.map((p) => [p.name, p.media.map((m) => m.path)])).toEqual([['The fog', ['studio/output/fog/drift.mp4']]]);
  expect(a.media).toEqual([]);
  setCut(g.root, { ...one([clip('x', 'a', { file: 'studio/output/fog/drift.mp4' })]), stamp: '' });
  expect(assemble(g.root).cut.sections[0].clips).toHaveLength(1);
  g.remove();
});
