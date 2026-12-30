import { areaNames, pieceNames, talkOf } from '../../../core/production.ts';
import type { Runs } from './runs.ts';

/** The Python stops with a fault of its own over a mark of where one has heard that is no number. */
const WHY = 'a broken mark of where one has heard stops the Python; ours hears from the start';
const broken = { code: WHY, stdout: WHY, stderr: WHY, files: WHY };

const runs: Runs = (p) => {
  const area = areaNames(p)[0];
  const place = `${area}/${pieceNames(p, area)[0]}`;
  const talk = talkOf(p, place);
  const heard = `${p.paths.areas}/${place}/room/.heard-bell`;
  const many = Array.from({ length: 121 }, (_, k) => `w${k}`).join(' ');
  const old = '\uFEFF# Room\r\n\r\n# 2020-01-01\r\n\r\n**10:00 tide:** sound: hör zu, 听 — out/a-1.mp4 and b.PNG\r\n\r\n**10:01 light-2:** all: see x/y.png\r\n\r\nno turn\r\n**10:02 director:** a page without its end';
  return [
    { typed: ['room', place, 'read'] },
    { typed: ['room', place, 'shown'] },
    { typed: ['room', area, 'read'] },
    { typed: ['room', `/${place.replace('/', '\\')}/`, 'say', 'bell', '  light: the  rope\n"goes" first $& '] },
    { typed: ['room', place, 'say', 'sound', 'Größer, 更大 🌊'] },
    { typed: ['room', place, 'say', 'bell', many] },
    { typed: ['room', place, 'say', 'director', many] },
    { typed: ['room', place, 'say', 'bell'] },
    { typed: ['room', place, 'say', 'bell', '   '] },
    { typed: ['room', place, 'say'] },
    { typed: ['room', place, 'hear'] },
    { typed: ['room', place, 'hear', 'bell'] },
    { typed: ['room', place, 'hear', 'bell'] },
    { typed: ['room', place, 'hear', 'sound', '--called'] },
    { typed: ['room', place, 'say', 'tide', 'sound, light: now'] },
    { typed: ['room', place, 'hear', 'sound-2', '--called', '--wait', '3'] },
    { typed: ['room', place, 'hear', 'motion', '--called', '--wait=0.2'] },
    { typed: ['room', place, 'hear', 'motion', '--wait', '-1'] },
    { typed: ['room', place, 'hear', 'motion', '--wait', '5'] },
    { typed: ['room', place, 'say', 'bell', 'a new day begins'], before: { [talk]: old } },
    { typed: ['room', place, 'read'] },
    { typed: ['room', place, 'shown'] },
    { typed: ['room', place, 'hear', 'bell'], before: { [heard]: '999999\n' } },
    { typed: ['room', place, 'hear', 'bell'], before: { [heard]: '7\n' } },
    { typed: ['room', place, 'hear', 'bell'], before: { [heard]: '' } },
    { typed: ['room', place, 'hear', 'bell'], before: { [heard]: 'a lot\n' }, wanted: broken },
    { typed: ['room', place, 'read'], before: { [talk]: '' } },
    { typed: ['room', place, 'hear', 'bell'], before: { [talk]: null, [heard]: null } },
    { typed: ['room', place, 'say', 'bell', 'the first turn of all'] },
    { typed: ['room', 'nowhere', 'read'] },
    { typed: ['room', '-', 'read'] },
    { typed: ['room', '..', 'read'] },
    { typed: ['room', place, 'shout', 'bell'] },
    { typed: ['room', place] },
    { typed: ['room', place, 'hear', 'bell', '--wait', 'long'] },
  ];
};
export default runs;
