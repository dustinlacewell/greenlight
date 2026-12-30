/** A whole small production, "Low tide", read as the site reads it: with its folders where they are by default, and moved. */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { context, serve } from '../server/http/app.ts';
import { openProduction, production } from '../server/production.ts';
import { FOLDERS as DEFAULTS } from '../../core/formats/folders.ts';
import { DIR, pages } from '../shared/folders.ts';
import type { State } from '../shared/types.ts';

const top = mkdtempSync(join(tmpdir(), 'greenlight-test-'));
// Not in one go: a picture may still be made from a film in there, and has to let go of it first.
afterAll(() => rm(top, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 }));

function copy(name: string, paths: Partial<typeof DEFAULTS> = {}): string {
  const root = join(top, name);
  cpSync(join(import.meta.dirname, 'invented'), root, { recursive: true });
  // The deepest first, so that a folder is not carried away with the one it lies in.
  for (const [key, to] of Object.entries(paths).reverse()) {
    mkdirSync(dirname(join(root, to)), { recursive: true });
    renameSync(join(root, DEFAULTS[key as keyof typeof DEFAULTS]), join(root, to));
  }
  const old = Object.entries(paths).map(([key, to]) => [DEFAULTS[key as keyof typeof DEFAULTS], to]);
  writeFileSync(join(root, 'greenlight.json'), JSON.stringify({ name: 'Low tide', patron: 'the owner', paths }));
  const told = [`${paths.verdicts ?? DEFAULTS.verdicts}/sent.md`, `${paths.verdicts ?? DEFAULTS.verdicts}/harbour.md`, `${paths.vision ?? DEFAULTS.vision}/notes.md`, `${paths.vision ?? DEFAULTS.vision}/hearts.json`];
  for (const page of told) writeFileSync(join(root, page), old.reduce((t, [from, to]) => t.replaceAll(`${from}/`, `${to}/`), readFileSync(join(root, page), 'utf8')));
  return root;
}

const empty = join(top, 'empty');
mkdirSync(empty);
writeFileSync(join(empty, 'greenlight.json'), '{"name":"Empty"}');
const homes = {
  'as it is': () => copy('plain'),
  'with its folders moved': () => copy('moved', { areas: 'film/places', output: 'made', verdicts: 'film/said', vision: 'film/aim', departments: 'crew', knowledge: 'books', record: 'talks' }),
};

async function open(root: string) {
  openProduction({ GREENLIGHT_PRODUCTION: root }, top);
  const door = { port: 0 };
  const server = serve(context(root), door, root);
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  door.port = (server.address() as AddressInfo).port;
  const at = `http://127.0.0.1:${door.port}`;
  return {
    get: (path: string) => fetch(at + path),
    json: async (path: string) => { const a = await fetch(at + path); expect(a.status, path).toBe(200); return a.json() as Promise<any>; },
    post: (path: string, body: object) => fetch(at + path, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', origin: at } }),
    close: () => { server.close(); server.closeAllConnections(); },
  };
}

const ASKED = ['/api/state', '/api/words', '/api/efforts', '/api/card', '/api/made-list', '/api/history', '/api/departments', '/api/studio/shelf', '/api/studio/know', '/api/studio/talks', '/api/studio/owned'];

describe.each(Object.entries(homes))('the invented production, %s', (_, home) => {
  let site: Awaited<ReturnType<typeof open>>;
  let film: State;
  beforeAll(async () => { site = await open(home()); film = await site.json('/api/state'); });
  afterAll(() => site.close());

  it('has its areas and pieces in the order of its own pages', () => {
    expect(film.sections[0].scenes.map((c) => [c.id, c.shots.map((s) => s.id)])).toEqual([
      ['harbour', ['harbour/quay', 'harbour/first-boat', 'harbour/all-boats']], ['lighthouse', ['lighthouse/lamp-room', 'lighthouse/stairs']], ['market', ['market/stalls']]]);
    expect(film.unread).toEqual([]);
  });
  it('knows what waits for the patron, and what they said', () => {
    expect(film.waiting.map((w) => [w.type, w.thing]).sort()).toEqual([['choice', 'lighthouse/lamp-room'], ['concept', 'lighthouse/stairs'], ['showing', 'harbour/first-boat']]);
    expect(film.asks).toHaveLength(1);
    const quay = film.sections[0].scenes[0].shots[0];
    expect(quay.media.find((m) => m.path === `${DIR.output}/harbour/quay/fog-1.mp4`)?.grade).toBe('loved');
  });
  it('answers at every address', { timeout: 60_000 }, async () => {
    for (const path of [...ASKED, '/api/studio/made/harbour%2Ffirst-boat', '/api/studio/stranger/harbour%2Ffirst-boat', '/api/effort/harbour-first-boat', '/api/departments/sound', '/api/departments/research/tides']) {
      expect((await site.get(path)).status, path).toBe(200);
    }
  });
  it('takes a verdict, a note and a mark on a green light, and writes them where its pages lie', async () => {
    const file = `${DIR.output}/harbour/first-boat/tilt-2.mp4`;
    expect((await site.post('/api/verdict', { file, kind: 'harbour', grade: 'liked', words: 'heavier now', title: 'The first boat', about: '', thing: 'harbour/first-boat' })).status).toBe(200);
    expect((await site.post('/api/note', { id: 'market/stalls', words: 'smaller' })).status).toBe(200);
    const text = (page: string) => readFileSync(join(production.root, page), 'utf8');
    expect(text(`${pages.verdicts}/harbour.md`)).toContain(`\`${file}\`\n- **words:** "heavier now"`);
    expect(text(pages.notes)).toMatch(/\| market\/stalls \| smaller\n/);
    const now: State = await site.json('/api/state');
    expect(now.waiting.some((w) => w.file === file)).toBe(false);
  });
});

describe('a production with nothing in it', () => {
  let site: Awaited<ReturnType<typeof open>>;
  beforeAll(async () => { site = await open(empty); });
  afterAll(() => site.close());
  it('answers at every address, and tells no fault', { timeout: 60_000 }, async () => {
    for (const path of ASKED) expect((await site.get(path)).status, path).toBe(200);
    expect(await site.json('/api/state')).toMatchObject({ sections: [], waiting: [], asks: [], unread: [] });
  });
  it('takes a first note', async () => {
    expect((await site.post('/api/note', { id: 'film', words: 'begin with the sea' })).status).toBe(200);
    expect(readFileSync(join(empty, pages.notes), 'utf8')).toContain('begin with the sea');
  });
});
