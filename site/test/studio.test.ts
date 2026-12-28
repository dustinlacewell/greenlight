import { symlinkSync } from 'node:fs';
import { join } from 'node:path';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { context, serve } from '../server/http/app.ts';
import { belongs, placeOf, talkFacts, type TalkRow } from '../server/model/studio-talks.ts';
import { plainName, plainPlace } from '../server/model/studio-words.ts';
import { studioAnswer } from '../server/read/studio.ts';
import { came, charter, front, turns, workRows } from '../server/read/studio-parse.ts';
import { names } from '../server/read/studio-stock.ts';
import { lead } from '../src/desk/studio/fold.ts';
import { upFrom } from '../src/desk/studio/address.ts';
import { stamp, unanswered } from '../src/desk/studio/talk-facts.ts';
import { fixture, PNG } from './fixture.ts';

const f = fixture();
const talk = (title: string, start: string, works: string[]): TalkRow =>
  ({ page: `12-26/${title}.md`, title, model: '', start: `2026-12-26 ${start}`, last: `2026-12-26 ${start}`, turns: 2, works });

f.put('studio/departments/matter/department.md', '---\nwhat: x\n---\n# Matter\n\n**Its question:** What is it made of?\n\n**Owns:** surfaces.\n\n**Digs in:**\n- `knowledge/rock`\n');
f.put('studio/departments/matter/work.md', '---\nwhat: x\n---\n# Work\n- areas/opening/stone | the stone\n- stock/matter | stone to use again\n- ../../secret | no\n');
f.put('studio/departments/matter/masters/a-man.md', '---\nwhat: how a man saw\n---\n# A man\n');
f.put('studio/areas/opening/stone/stone.md', '# The stone\n\nWe use stock/matter/wet-timber.');
f.put('studio/output/opening/stone/strip.png', PNG);
f.put('studio/output/opening/stone/frames/0001.png', PNG);
f.put('studio/stock/matter/wet-timber/card.md', '---\nwhat: timber, wet once\n---\n# Wet timber\n');
f.put('studio/stock/matter/wet-timber/proof.png', PNG);
f.put('studio/knowledge/rock/a-best.md', '# Best\n');
f.put('studio/knowledge/rock/a/beds/how-beds_lie.md', '# Beds\n');
f.put('studio/record/index.json', JSON.stringify([{ page: '12-26/1900-stone.md', title: 'Stone: the first try', model: '',
  start: '2026-12-26 19:00', last: '2026-12-26 19:20', turns: 2, works: ['areas/opening/stone'] }]));
f.put('studio/record/12-26/1900-stone.md', '---\nwhat: x\n---\n# Stone\n\n## 19:00 The director\n\nMake granite.\n\n## A heading inside\n\n## 19:20 The maker\n\nDone.\n');
f.put('outside-the-roots.md', 'secret');
f.put('studio/vision/private.md', 'secret');

const get = (path: string) => studioAnswer(f.root, new URL(path, 'http://x'));
const body = (path: string) => get(path).body as any;

afterAll(() => f.remove());

describe('the pages, read', () => {
  it('a charter and a work list', () => {
    const c = charter('**Its question:** Where?\n\n**Owns:** frame.\n\n**Digs in:**\n- `knowledge/light`\n- `knowledge/motion`\n\n## Learned\n- `knowledge/no`\n');
    expect([c.question, c.owns, c.digs]).toEqual(['Where?', 'frame.', ['light', 'motion']]);
    expect(charter('**Digs in:**\n- nothing yet: never researched\n').digs).toEqual([]);
    expect(workRows('- areas/a | one\n- ../x | no\n- stock/b/ | two\n')).toEqual([{ path: 'areas/a', words: 'one' }, { path: 'stock/b', words: 'two' }]);
  });
  it('a talk is cut at its turns and nowhere else', () => {
    expect(turns('## 19:00 The director\n\nA.\n\n## Not a turn\n\nB.\n\n## 19:20 The maker\n\nC.\n')).toEqual(
      [{ hour: '19:00', who: 'director', text: 'A.\n\n## Not a turn\n\nB.' }, { hour: '19:20', who: 'maker', text: 'C.' }]);
  });
  it('a page from Windows has plain line ends', () => expect(front('---\r\nwhat: w\r\n---\r\n- a\r\n')).toEqual({ what: 'w', body: '- a\n' }));
  it('names in plain words', () => {
    expect([plainName('0658-outline_of-it.md'), plainName('rule54'), plainName('a-long-way.md')]).toEqual(['Outline of it', 'Rule54', 'A long way']);
    expect(plainPlace('studio/areas/opening/quay-gate')).toBe('Opening · Quay gate');
  });
  it('what came out of a talk is the first thing said of the work', () => {
    expect(came('Done.\n\nThe **arm** leads to the history. It is weak.\n\nPictures: `/work/x/y/z.png`')).toBe('The arm leads to the history.');
    expect(came('I put it in studio/areas/opening/the-oar/sheet.png and looked. More.')).toBe('I put it in sheet.png and looked.');
    expect(came('Done. The wall holds at every size.')).toBe('Done. The wall holds at every size.');
    expect(came('Three of them are checked, in /work/x/y/history/.')).toBe('Three of them are checked, in history.');
    expect(came('Paths:\n- a/b/c/')).toBeUndefined();
  });
  it('a talk with no hand-back is at work for two hours, then ended', () => {
    const last = '2026-12-26 19:00';
    expect([unanswered({ last }, stamp('2026-12-26 20:59')), unanswered({ last }, stamp('2026-12-26 21:01'))]).toEqual(['Still at work', 'Ended without an answer']);
  });
  it('talks stand under the scene and place they worked on', () => {
    const at = (...works: string[]) => placeOf(talk('t', '19:00', works), (p) => p === 'areas/market/crossing').title;
    expect([at('areas/market/crossing/squall'), at('areas/market/brief'), at('stock/tool/verdict', 'departments/production/open/x'), at()])
      .toEqual(['Market · Crossing', 'Market', 'Production', 'No place named']);
  });
  it('a part is named whole', () => {
    expect(names('sys.path /work/x/studio/stock/place/door/door.py', 'place/door')).toBe(true);
    expect(names('stock\\place\\door', 'place/door')).toBe(true);
    expect(names('stock/place/doors-in', 'place/door')).toBe(false);
  });
  it('the first sentence of a long piece', () => expect(lead('**Do** this. Then that.')).toEqual(['Do this.', 'Then that.']));
  it('one step back', () => {
    expect(upFrom('owned', new URLSearchParams('part=a/b'))).toBe('/studio/owned');
    expect(upFrom('talks', new URLSearchParams('q=arm&page=a'))).toBe('/studio/talks?q=arm');
    expect(upFrom('talks', new URLSearchParams())).toBeUndefined();
  });
});

describe('the facts of a talk', () => {
  const rows = [talk('one', '20:38', ['areas/stroll/stroll', 'areas/stroll/lists/one']), talk('two', '20:39', ['areas/stroll/stroll']),
    talk('late', '21:30', ['areas/stroll/stroll']), talk('The enemy of fog', '21:23', ['areas/stroll', 'areas/stroll/stroll']),
    talk('Site', '20:40', ['departments/production/open/look-backs/x'])];
  const facts = talkFacts(rows, () => false);
  it('rivals: started on the same folder within 30 minutes', () =>
    expect(rows.map((r) => facts.get(r.page)!.rivals)).toEqual([1, 1, 0, 0, 0]));
  it('a critic sees what was started before it was sent', () =>
    expect(rows.map((r) => facts.get(r.page)!.critics.length)).toEqual([1, 1, 0, 0, 0]));
  it('a look back is nobody\'s work', () => expect(belongs(rows[4], ['departments/production/open'])).toBe(false));
});

describe('what the studio answers', () => {
  it('the stock, its card and where it is used', () => {
    const part = body('/api/studio/owned').kinds.find((k: any) => k.name === 'matter').parts[0];
    expect([part.title, part.what, part.picture.path]).toEqual(['Wet timber', 'timber, wet once', 'studio/stock/matter/wet-timber/proof.png']);
    expect(body('/api/studio/owned?part=matter/wet-timber').used).toEqual([{ path: 'studio/areas/opening/stone', title: 'Opening · Stone' }]);
    expect(get('/api/studio/owned?part=../departments').status).toBe(404);
  });
  it('talks, searched in title and words', () => {
    expect(body('/api/studio/talks').talks).toMatchObject([{ title: 'Stone: the first try' }]);
    expect(body('/api/studio/talks?q=granite').talks[0].snippet).toContain('granite');
    expect(body('/api/studio/talks?q=nothing-of-the-kind')).toEqual({ talks: [], all: 1 });
  });
  it('one page, and a talk in turns', () => {
    const page = body('/api/studio/page?path=studio/record/12-26/1900-stone.md');
    expect([page.title, page.turns.length, page.talk.came]).toEqual(['Stone: the first try', 2, undefined]);
    expect(body('/api/studio/page?path=studio/knowledge/rock/a-best.md')).toMatchObject({ title: 'Best', text: '' });
  });
  it.each(['outside-the-roots.md', 'studio/vision/private.md', 'studio/vision/notes.md', 'studio/knowledge/../outside-the-roots.md',
    'studio/areas/../vision/private.md', 'studio/areas/..%2Fvision/private.md', 'knowledge\\..\\outside-the-roots.md', '../x.md', '/etc/x.md', 'C:/x.md',
    'studio/output/opening/stone/strip.png', 'studio/stock/matter/wet-timber/proof.png', 'studio/record/index.json', 'studio/areas', ''])(
    'never sends %s', (path) => expect(get(`/api/studio/page?path=${encodeURIComponent(path)}`).status).toBe(404));
  it('nor a link that leads out of the roots', () => {
    symlinkSync(join(f.root, 'studio/vision'), join(f.root, 'studio/areas/way-out'), 'junction');
    expect(get('/api/studio/page?path=studio/areas/way-out/private.md').status).toBe(404);
  });
  it('no other address', () => {
    expect(['/api/studiox', '/api/studio/x', '/api/studio', '/api/studio/department/..%2F..%2Ffilm', '/api/studio/talks/x'].map((p) => get(p).status))
      .toEqual([404, 404, 404, 404, 404]);
  });
});

describe('the same door as every address', () => {
  // Any free port: the door is told which one once the server has it.
  const door = { port: 0 };
  let server: Server;
  beforeAll(async () => {
    server = serve(context(f.root), door);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    door.port = (server.address() as AddressInfo).port;
  });
  afterAll(() => { server.close(); server.closeAllConnections(); });
  const ask = async (headers: Record<string, string>, path = '/api/studio/talks') => (await fetch(`http://127.0.0.1:${door.port}${path}`, { headers })).status;
  it('answers this machine', async () => expect(await ask({})).toBe(200));
  it('refuses a foreign origin and a visitor behind a proxy', async () => {
    expect(await ask({ origin: 'http://evil.example' })).toBe(403);
    expect(await ask({ 'x-forwarded-for': '1.2.3.4' })).toBe(403);
  });
  it('and so for every door of the departments', async () => {
    for (const path of ['', '/matter', '/matter/research', '/research/rock', '/page?path=studio/knowledge/rock/a-best.md', '/search?q=beds']) {
      const door = `/api/departments${path}`;
      expect([await ask({}, door), await ask({ origin: 'http://evil.example' }, door), await ask({ 'x-forwarded-for': '1.2.3.4' }, door)], door).toEqual([200, 403, 403]);
    }
    expect(await ask({}, '/api/departments/page?path=studio/vision/private.md')).toBe(404);
  });
});
