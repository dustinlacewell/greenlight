import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const OPEN = 'studio/departments/production/open';
const part = (out: string, title: string): string[] | undefined =>
  out.split('\n\n').find((p) => p.startsWith(title))?.split('\n').slice(1).map((line) => line.trim());

it('names each thing that waits under its title', async () => {
  const { call, put } = studio();
  put('studio/vision/wants.md', '- [ ] 2026-12-02 14:40 | rope | I want fog\n- [x] 2026-12-02 14:40 | hull | signed\n');
  put(`${OPEN}/hand-ins/2026-12-02-155000-rope.json`, JSON.stringify({ job: 'rope', at: '2026-12-02 15:50:10', files: [{ path: 'a.mp4', mark: '0' }] }));
  put(`${OPEN}/look-backs/rope.md`, '- [ ] sound: listen to the hull\n- [x] sound: heard\n');
  const { out } = await call('clock');
  expect(out).toMatch(/^Low tide, 2026-12-02 16:00\n/);
  expect(out).toMatch(/\n\nThen answer in writing: greenlight gate hour 12-02-16$/);
  expect(part(out, 'THE OWNER SPOKE.')).toContainEqual(expect.stringMatching(/^[0-9a-f]{4} {2}note: harbour: I want to smell the mud \(2026-12-02 15:42\)$/));
  expect(part(out, 'MAKERS WANT')).toEqual(['rope: I want fog']);
  expect(part(out, 'HANDED IN')).toEqual(['rope: a.mp4']);
  expect(part(out, 'ASKED OF DEPARTMENTS')).toContainEqual(expect.stringMatching(/asked: sound: listen to the hull \(rope\)$/));
  expect(part(out, 'BEFORE THE OWNER')).toContain('2026-12-02 15:55  studio/output/lighthouse/lamp-room/warm.png');
});

it('cuts a long list and says so', async () => {
  const { call, put } = studio();
  put('studio/vision/wants.md', Array.from({ length: 15 }, (_, k) => `- [ ] 2026-12-02 14:40 | job-${k} | I want ${k}\n`).join(''));
  expect(part((await call('clock')).out, 'MAKERS WANT')).toHaveLength(13);
  expect((await call('clock')).out).toContain('  and 3 more: greenlight clock --all');
  expect(part((await call('clock', '--all')).out, 'MAKERS WANT')).toHaveLength(15);
});

it('a fresh production is told what comes next', async () => {
  const { call, put } = studio();
  put('studio/vision/the-work.md', 'FILL THIS IN');
  expect(part((await call('clock')).out, 'TO BEGIN WITH')).toEqual(['Fill in studio/vision/the-work.md with the person who owns the vision. Nobody can begin before.']);
});

it('programs of the production speak in it, and one that fails stops nothing', async () => {
  const words = (text: string) => new TextEncoder().encode(text);
  const { call, put, read } = studio({
    run: (program) => ({ status: program === 'good' ? 0 : 3, stdout: words(program === 'good' ? 'two bets are open\n' : ''), stderr: words('Trace\nit broke\n') }),
  });
  put('greenlight.json', JSON.stringify({ ...JSON.parse(read('greenlight.json')), also: { clock: { BETS: 'good', LOST: 'bad --now' } } }));
  const { out } = await call('clock');
  expect(part(out, 'BETS')).toEqual(['two bets are open']);
  expect(part(out, 'LOST')).toEqual(['`bad --now` failed: it broke']);
});
