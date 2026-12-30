import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const PLACE = 'harbour/first-boat';
const TALK = `studio/areas/${PLACE}/room/talk.md`;

it('a day gets one heading, and each voice hears what the others said since it last heard', async () => {
  const { call, read, put } = studio();
  put(TALK, '# Room\n');
  expect(await call('room', PLACE, 'say', 'bell', 'the rope goes first')).toMatchObject({ code: 0, out: `said in ${TALK}` });
  await call('room', PLACE, 'say', 'tide', 'sound: hör the water');
  expect(read(TALK)).toBe('# Room\n# 2026-12-02\n\n**16:00 bell:** the rope goes first\n\n**16:00 tide:** sound: hör the water\n\n');
  expect(await call('room', PLACE, 'hear', 'bell')).toMatchObject({ code: 0, out: '**16:00 tide:** sound: hör the water' });
  expect(await call('room', PLACE, 'hear', 'bell')).toMatchObject({ code: 1, out: 'Nothing new.' });
});

it('who waits for a call sleeps until one comes, and others pass', async () => {
  let paused = 0;
  const { call, put } = studio({
    pause: async (seconds) => {
      paused += seconds;
      if (paused === 4) await call('room', PLACE, 'say', 'tide', 'light: not for sound');
      if (paused === 10) await call('room', PLACE, 'say', 'tide', 'sound: now you');
    },
  });
  put(TALK, '');
  expect(await call('room', PLACE, 'hear', 'sound', '--called', '--wait', '60')).toMatchObject({ code: 0, out: '**16:00 tide:** light: not for sound\n\n**16:00 tide:** sound: now you' });
  expect(paused).toBe(10);
  expect(await call('room', PLACE, 'hear', 'sound', '--wait', '3', '--called')).toMatchObject({ code: 1, out: 'Nobody has called you.' });
});

it('says no', async () => {
  const { call } = studio();
  expect(await call('room', PLACE, 'say', 'bell', 'word '.repeat(121))).toMatchObject({ code: 1, err: '121 words. One idea a turn, 120 words at most.' });
  expect(await call('room', PLACE, 'hear')).toMatchObject({ code: 1, err: `Who are you? greenlight room ${PLACE} hear WHO` });
});
