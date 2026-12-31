import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const OPEN = 'studio/departments/production/open';
const HULL = 'studio/stock/matter/hull';
const PAGE = 'studio/departments/sound/handbook/ropes.md';
const handIn = (job: string, at: string, changed: string[], won: { what: string; path: string }[] = []): string => JSON.stringify({
  job, at, since: at, files: [], lookBack: '', backMark: '', learned: `We learned of ${job}, so from now on we do.`, changed: changed.map((path) => ({ path, diff: '' })), nothingNew: '', won,
});

/** Two pieces: the boat calls the hull and cites the page, the quay uses nothing. */
function harbour() {
  const s = studio();
  s.put(`${HULL}/card.md`, '# Hull\n\nHow it creaks: `departments/sound/handbook/ropes.md`\n');
  s.put(`${HULL}/hull.py`, 'steel = 1\n');
  s.put(PAGE, '# Ropes\n');
  s.put('studio/areas/harbour/first-boat/boat.py', "sys.path.insert(0, ROOT / 'stock' / 'matter' / 'hull')\n");
  s.put('studio/areas/harbour/first-boat/room/talk.md', 'see stock/tool/only-talked-of\n');
  s.put('studio/areas/harbour/quay/quay.py', 'stone = 1\n');
  s.put(`${OPEN}/hand-ins/2026-12-01-100000-early.json`, handIn('early', '2026-12-01 10:00', [`${HULL}/hull.py`]));
  s.put(`${OPEN}/hand-ins/2026-12-02-100000-hull-two.json`, handIn('hull-two', '2026-12-02 10:00', [`${HULL}/hull.py`, `${HULL}/card.md`], [{ what: 'a hull that lands on one end', path: `${HULL}/card.md` }]));
  s.put(`${OPEN}/hand-ins/2026-12-02-110000-creak.json`, handIn('creak', '2026-12-02 11:00', [PAGE]));
  s.put(`${OPEN}/hand-ins/2026-12-02-120000-idle.json`, handIn('idle', '2026-12-02 12:00', []));
  return s;
}

it('tells what every job made better, newest first, each thing once', async () => {
  const { out } = await harbour().call('changelog');
  expect(out.split('\n').filter((line) => line.startsWith('- ')).map((line) => /\((.*)\)$/.exec(line)![1])).toEqual(['creak', 'hull-two', 'early']);
  expect(out.split(`better: ${HULL}: a hull that lands on one end`).length).toBe(2);
});

it('says of a thing what happened to it, what is new in what it cites, and what uses it', async () => {
  const [head, own, news, users] = (await harbour().call('changelog', HULL)).out.split('\n\n');
  expect(head).toBe(HULL);
  expect(own).toContain('hull-two');
  expect(own).not.toContain('creak');
  expect(news).toContain('(creak)');
  expect(users).toBe('Used by:\n- studio/areas/harbour/first-boat');
  expect(await harbour().call('changelog', 'studio/stock/matter/nothing')).toMatchObject({ code: 1 });
});

it('hands a maker what got better since somebody last began there, and only in what the piece uses', async () => {
  const { call, put } = harbour();
  const news = async (job: string, where: string) => /BETTER SINCE SOMEBODY LAST WORKED HERE =====\n([^=]*)/.exec((await call('begin', job, where, 'sound')).out)?.[1] ?? '';
  expect(await news('nobody-before', 'harbour/first-boat')).toBe('');
  put(`${OPEN}/begun.md`, '- 2026-12-01 12:00 | old | harbour/first-boat | sound\n- 2026-12-01 12:00 | older | harbour/quay | sound\n');
  const told = await news('boat', 'harbour/first-boat');
  expect(told).toContain(`${HULL}: a hull that lands on one end. We learned of hull-two`);
  expect(told).not.toMatch(/early|only-talked-of/);
  expect(await news('quay', 'harbour/quay')).toBe('');
});
