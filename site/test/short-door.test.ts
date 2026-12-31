/** The doors of the short lines on a small production, over the net, with a stand-in for the model. */
import { rm } from 'node:fs/promises';
import { appendFileSync, mkdirSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { context, serve } from '../server/http/app.ts';
import { shortDoor } from '../server/http/short.ts';
import { stretches, roomKey } from '../server/model/history/rooms.ts';
import { openProduction, production } from '../server/production.ts';
import { spoken } from '../../core/formats/talk.ts';
import type { Lines, Summaries } from '../shared/short.ts';
import { fixture } from './fixture.ts';

const f = fixture();
const TALK = 'studio/areas/opening/quay-gate/room/talk.md';
const asked: string[] = [];
const stand = async (_account: string | undefined, _model: string, _system: string, words: string) => {
  asked.push(words);
  return JSON.stringify({ lines: (JSON.parse(words).texts as { n: number }[]).map((t) => ({ n: t.n, line: `line ${t.n}` })) });
};
let base = '';
let close = () => {};
const run: (() => void)[] = [];
const settle = async () => { while (run.length) { run.shift()!(); await new Promise((r) => setTimeout(r, 20)); } };
const before = process.env['GREENLIGHT_CACHE'];

beforeAll(async () => {
  delete process.env['GREENLIGHT_CACHE'];
  mkdirSync(join(f.root, 'studio/areas/opening/quay-gate/room'), { recursive: true });
  appendFileSync(join(f.root, TALK), '# 2026-12-02\n\n**14:20 sound:** The harbour breathes out first, six seconds of falling air, very low, and only then does the rope move at all.\n\n'
    + '**14:21 patron:** Much slower than that, please.\n\n**14:24 light:** One lamp goes out for each of those six seconds.\n\n');
  f.put('greenlight.json', '{"name":"x"}');
  openProduction({ GREENLIGHT_PRODUCTION: f.root });
  const ctx = { ...context(f.root), short: shortDoor(f.root, { allowance: async () => undefined, ask: stand, later: (go) => { run.push(go); } }) };
  const door = { port: 0 };
  const server = serve(ctx, door, f.root);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  door.port = (server.address() as AddressInfo).port;
  base = `http://127.0.0.1:${door.port}`;
  close = () => { server.close(); server.closeAllConnections(); };
});
afterAll(async () => {
  close();
  if (before !== undefined) process.env['GREENLIGHT_CACHE'] = before;
  await rm(f.root, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });
});

const post = async <T,>(path: string, body: unknown): Promise<{ status: number; data: T }> => {
  const answer = await fetch(`${base}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify(body) });
  return { status: answer.status, data: await answer.json() as T };
};
const room = () => ({ id: 'r', kind: 'room', ref: roomKey(TALK, stretches(spoken(`# 2026-12-02\n\n**14:20 sound:** x\n`, 0))[0]), shown: '' });
const long = 'I have raised the second lamp a little and the whole quay now reads from the far side of the water.';
const notice = { id: 'n', kind: 'notice', shown: long, parts: [{ who: 'light', text: long }, { who: 'patron', text: 'Is the quay too dark?' }] };

describe('the doors of the short lines', () => {
  it('answer at once, ask behind, and then hand the lines out', async () => {
    const asks = [room(), notice];
    expect((await post<Lines>('short', { asks })).data).toEqual({ lines: {}, wait: true });
    await settle();
    expect((await post<Lines>('short', { asks })).data).toEqual({ lines: { r: 'line 1', n: 'line 2' }, wait: false });
    const texts = (JSON.parse(asked[0]).texts as { text: string }[]).map((t) => t.text);
    expect(texts[0]).toContain('sound: The harbour breathes out first');
    expect(asked.join()).not.toMatch(/slower|too dark/);
    expect(asked).toHaveLength(1);
  });

  it('find no talk outside of the areas, and take no order for one', async () => {
    const asks = [{ id: 'a', kind: 'room', ref: 'room:../../x@2026-12-02 14' }, { id: 'b', kind: 'other', parts: [], shown: '' }, { id: 'c' }, 7];
    expect((await post<Lines>('short', { asks })).data).toEqual({ lines: {}, wait: false });
  });

  it('tell and change the model, and ask nothing when it is off', async () => {
    const state = await (await fetch(`${base}/api/short-setting`)).json() as Summaries;
    expect([state.model, state.most > 0]).toEqual(['haiku', true]);
    expect((await post('short-setting', { model: 'gpt' })).status).toBe(400);
    expect((await post<Summaries>('short-setting', { model: 'off' })).data.model).toBe('off');
    expect((await post<Lines>('short', { asks: [notice] })).data).toEqual({ lines: {}, wait: false, off: true });
  });

  it('are shut on a site that only reads', async () => {
    Object.assign(production, { readonly: true });
    expect((await post('short', { asks: [notice] })).status).toBe(400);
    expect((await post('short-setting', { model: 'opus' })).status).toBe(400);
    Object.assign(production, { readonly: false });
  });
});
