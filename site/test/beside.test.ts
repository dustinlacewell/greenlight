/** Long reading goes on in a thread beside the server: visitors are answered meanwhile, and a thread that ends is begun again. */
import { writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { context, serve } from '../server/http/app.ts';
import type { Door } from '../server/http/guard.ts';
import { helper } from '../server/http/helper.ts';
import { fixture } from './fixture.ts';

const f = fixture();
const door: Door = { port: 0 };
const ctx = context(f.root);
const server = serve(ctx, door, f.root);
f.put('index.html', '<title>site</title>');
beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  door.port = (server.address() as AddressInfo).port;
});
afterAll(() => { server.close(); server.closeAllConnections(); f.remove(); });
const ask = (path: string) => fetch(`http://127.0.0.1:${door.port}${path}`);

it('pages are sent while the film is read', { timeout: 60_000 }, async () => {
  const notes = Array.from({ length: 40_000 }, (_, i) => `- [ ] 2026-12-26 12:00 | quay-gate | @2.5s darker ${i} [on \`a.mp4\`]`);
  f.put('studio/vision/notes.md', `# Notes\n\n${notes.join('\n')}\n`);
  let reading = true;
  const from = performance.now();
  const read = ctx.live.build().then(() => { reading = false; return performance.now() - from; });
  const waits: number[] = [];
  while (reading) {
    const asked = performance.now();
    expect((await ask('/')).status).toBe(200);
    waits.push(performance.now() - asked);
  }
  expect(waits.length).toBeGreaterThan(5);
  expect(Math.max(...waits)).toBeLessThan((await read) / 2);
  const film = await (await ask('/api/state')).json() as { entries: unknown[] };
  expect(film.entries.length).toBeGreaterThan(39_000);
});

it('those who ask together at the very first wait for one reading', { timeout: 30_000 }, async () => {
  const all = await Promise.all(['/api/state', '/api/words', '/api/history', '/api/studio/know'].map(ask));
  expect(all.map((a) => a.status)).toEqual([200, 200, 200, 200]);
});

it('a thread that ends is begun again, told what it must know, and asked once more', async () => {
  const file = join(f.root, 'thread.mjs');
  writeFileSync(file, `import { parentPort, workerData } from 'node:worker_threads';
import { existsSync, writeFileSync } from 'node:fs';
let told;
parentPort.on('message', (m) => {
  if ('tell' in m) { told = m.tell; return; }
  if (m.ask === 'always' || !existsSync(workerData)) { writeFileSync(workerData, ''); process.exit(1); }
  parentPort.postMessage({ id: m.id, value: told + ' ' + m.ask });
});`);
  const thread = helper(file, join(f.root, 'died-once'), { first: () => ['well'] });
  expect(await thread.ask('answered')).toBe('well answered');
  await expect(thread.ask('always')).rejects.toThrow('twice');
  expect(await thread.ask('still here')).toBe('well still here');
  thread.stop();
});
