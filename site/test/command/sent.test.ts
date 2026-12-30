import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const FILM = 'studio/output/harbour/first-boat/tilt-3.mp4';
const NOTE = 'The boat tips, third piece of the harbour';
const MARK = createHash('sha1').update('a film').digest('hex').slice(0, 12);

it('lets a thing through only when every check did, and then puts it on top of the list', async () => {
  const { call, put, read } = studio();
  const send = async (): Promise<string> => {
    const { code, out, err } = await call('sent', FILM, NOTE);
    return code ? err : out;
  };
  put(FILM, 'a film');
  expect((await call('sent', FILM, 'too short')).err).toContain('Say in plain words');
  expect(await send()).toContain('It was not handed in.');
  put('studio/departments/production/open/hand-ins/a.json', JSON.stringify({ job: 'a', at: '2026-12-02 15:00', files: [{ path: FILM, mark: MARK }], changed: [], backMark: '' }));
  expect(await send()).toContain('The gate is not open.');
  put('studio/departments/production/open/gates.md', `## 2026-12-02 15:30 | show | ${FILM} | open\n1. yes\n`);
  expect(await send()).toContain('No stranger has said what happens in this film.');
  put('studio/output/harbour/first-boat/tilt-3.seen.md', `- film: \`${FILM}\` ${MARK}\n- verdict: same\n`);
  expect(await send()).toContain(`${FILM} lies before the owner.`);
  expect(read('studio/verdicts/sent.md')).toContain(`# Sent\n\n- 2026-12-02 16:00 | \`${FILM}\` | ${MARK} | ${NOTE}\n- 2026-12-01 15:50 |`);
  expect((await call('sent')).out).toContain(`${FILM}  ${NOTE}`);
  expect(await send()).toContain('was shown already');
  put(FILM, 'another film');
  expect(await send()).toContain('What was shown is never written over');
});
