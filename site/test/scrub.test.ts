/** The small frames under the pointer and the wave under a clip: what is told, what ffmpeg makes of a real film, and that both are kept. */
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { context, serve } from '../server/http/app.ts';
import type { Door } from '../server/http/guard.ts';
import { loudnessOf, meter } from '../server/media/loudness.ts';
import { queue } from '../server/media/queue.ts';
import { cacheRoot } from '../server/media/cache-root.ts';
import { scrubCell, scrubSheet } from '../shared/scrub.ts';
import { fixture } from './fixture.ts';

describe('the sheet', () => {
  it('has a frame every half second, 240 wide, sixteen in a row', () =>
    expect(scrubSheet({ seconds: 10, width: 1920, height: 804 })).toEqual({ columns: 16, rows: 2, count: 20, step: 0.5, width: 240, height: 100 }));
  it('has at most 240 frames, and wider steps for a long film', () => {
    expect(scrubSheet({ seconds: 120, width: 160, height: 90 })).toMatchObject({ count: 240, step: 0.5, rows: 15 });
    expect(scrubSheet({ seconds: 600, width: 160, height: 90 })).toMatchObject({ count: 240, step: 2.5, rows: 15 });
  });
  it('has one frame for the shortest film, and none for what is no film', () => {
    expect(scrubSheet({ seconds: 0.04, width: 160, height: 90 })).toMatchObject({ columns: 1, rows: 1, count: 1 });
    expect(scrubSheet({ seconds: 0, width: 0, height: 0 })).toBeUndefined();
  });
  it('knows where the frame of a second is', () => {
    const sheet = scrubSheet({ seconds: 10, width: 160, height: 90 })!;
    expect([0, 0.49, 0.5, 8, 9.99, 99, -1].map((s) => { const c = scrubCell(sheet, s); return [c.column, c.row]; }))
      .toEqual([[0, 0], [0, 0], [1, 0], [0, 1], [3, 1], [3, 1], [0, 0]]);
  });
});

describe('the loudness', () => {
  it('is 0 for silence, 100 at the most, and even steps between', () =>
    expect([[0, 1], [32768 ** 2, 1], [3276.8 ** 2, 1], [327.68 ** 2, 1], [1, 1]].map(([sum, n]) => loudnessOf(sum, n))).toEqual([0, 100, 67, 33, 0]));
  it('takes the samples in pieces of any size, and counts what is left over', () => {
    const samples = Buffer.alloc(900 * 2);
    for (let i = 0; i < 900; i++) samples.writeInt16LE(i < 400 ? 0 : 32767, i * 2);
    const by = meter();
    for (let at = 0; at < samples.length; at += 7) by.take(samples.subarray(at, at + 7));
    expect(by.all()).toEqual([0, 100, 100]);
  });
});

it('a few jobs at once, never more, and the same one once', async () => {
  let [now, most, runs] = [0, 0, 0];
  const line = queue(2);
  const job = async () => { runs++; most = Math.max(most, ++now); await wait(5); now--; return true; };
  const failed = line('bad', async () => { throw new Error('no'); });
  expect(await Promise.all(['a', 'b', 'a', 'c', 'd', 'e'].map((k) => line(k, job)))).toEqual(Array(6).fill(true));
  expect([await failed, most, runs]).toEqual([false, 2, 5]);
});

describe('at the door, from real films', () => {
  const f = fixture();
  const LIES = 'studio/output/opening/quay-gate';
  // A red second, a green second, a blue second and a half; loud for the first two seconds.
  const colours = ['red:d=1', 'lime:d=1', 'blue:d=1.5'].flatMap((c) => ['-f', 'lavfi', '-i', `color=c=${c}:s=320x180:r=24`]);
  execFileSync('ffmpeg', ['-v', 'error', ...colours, '-f', 'lavfi', '-i', "aevalsrc='if(lt(t,2),0.5*sin(2*PI*440*t),0)':d=3.5:s=48000",
    '-filter_complex', '[0][1][2]concat=n=3', '-pix_fmt', 'yuv420p', join(f.root, LIES, 'loud.mp4')]);
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=s=90x160:d=1', '-pix_fmt', 'yuv420p', join(f.root, LIES, 'mute.mp4')]);
  const door: Door = { port: 0 };
  const server = serve(context(f.root), door, join(f.root, 'page'));
  beforeAll(async () => {
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    door.port = (server.address() as AddressInfo).port;
  });
  afterAll(() => { server.close(); server.closeAllConnections(); f.remove(); });
  const ask = (what: string, name: string) => fetch(`http://127.0.0.1:${door.port}/api/${what}?p=${LIES}/${name}`);
  const kept = () => readdirSync(cacheRoot(f.root)).sort();

  it('each frame of the sheet is the one at its second', async () => {
    expect(await (await ask('scrub', 'loud.mp4')).json()).toEqual({ columns: 7, rows: 1, count: 7, step: 0.5, width: 240, height: 136 });
    const answer = await ask('scrub-sheet', 'loud.mp4');
    expect([answer.status, answer.headers.get('content-type')]).toEqual([200, 'image/jpeg']);
    const dots = execFileSync('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-vf', 'scale=7:1:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { input: Buffer.from(await answer.arrayBuffer()) });
    expect(Array.from({ length: 7 }, (_, i) => 'rgb'[[0, 1, 2].sort((a, b) => dots[i * 3 + b] - dots[i * 3 + a])[0]]).join('')).toBe('rrggbbb');
  });
  it('the loudness has twenty numbers a second, and none for a film without a sound', async () => {
    const list = await (await ask('loudness', 'loud.mp4')).json() as number[];
    expect(Math.abs(list.length - 70)).toBeLessThanOrEqual(1);
    expect(Math.min(...list.slice(2, 38))).toBeGreaterThan(75);
    expect(Math.max(...list.slice(42))).toBeLessThan(5);
    expect(await (await ask('loudness', 'mute.mp4')).json()).toEqual([]);
  });
  it('both are kept, and nothing half made is left', async () => {
    const before = kept();
    await Promise.all([ask('scrub-sheet', 'loud.mp4'), ask('loudness', 'loud.mp4')]);
    expect(kept()).toEqual(before);
    expect(before.some((name) => name.includes('writing'))).toBe(false);
  });
  it('what is no film has neither', async () => {
    for (const what of ['scrub', 'scrub-sheet', 'loudness'])
      for (const name of ['door.png', 'door.mp4', 'none.mp4', '../../../../outside.mp4']) expect((await ask(what, name)).status).toBe(404);
  });
});
