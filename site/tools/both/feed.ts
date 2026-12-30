import { areaNames, feedOf, pieceNames, talkOf, toldOf } from '../../../core/production.ts';
import type { Run, Runs } from './runs.ts';

const line = (e: Record<string, unknown>): string => `${JSON.stringify(e)}\n`;

const runs: Runs = (p) => {
  const area = areaNames(p)[0];
  const place = `${area}/${pieceNames(p, area)[0]}`;
  const other = `${areaNames(p).at(-1)!}/${pieceNames(p, areaNames(p).at(-1)!)[0]}`;
  const film = `${p.paths.output}/${place}/fall-1.mp4`;
  const me = (name: string) => ({ env: { GREENLIGHT_ME: name } });
  const as = (name: string, ...typed: string[]): Run => ({ typed, ...me(name) });
  const broken = [
    'not json', '[1]', line({ id: 'x-1', who: 'x' }).trimEnd(), '',
    line({ id: 'old-1', when: '2020-01-01T10:00:00', who: 'old', what: 'post', kind: 'sketch', words: 'Ein Satz, lang genug, über 🌊 und das $& Meer hinaus', at: 1234567.5 }).trimEnd(),
    line({ id: 'patron-1', when: '2020-01-02T10:00:00', who: 'patron', what: 'comment', of: 'old-1', words: 'more @old', at: 12.25, pictures: ['in/a.png', 'in/b.png'] }).trimEnd(),
    line({ id: 'director-1', when: '2020-01-02T10:00:00', who: 'director', what: 'comment', of: 'old-1', words: 'small', at: 0.00001234 }).trimEnd(),
  ].join('\r\n');
  return [
    { typed: ['feed', 'follow', 'bell', place] },
    { typed: ['feed', 'follow', 'lamp', `/${place.replace('/', '\\')}/`] },
    { typed: ['feed', 'follow', 'sound-2', other] },
    { typed: ['feed', 'post', place, 'rope-light', 'test', film, '  The rope is  lit from\n below now, größer $& ', '--touches', 'sound, light,sound', '--touches=motion', '--asks', ' two  sounds '], before: { [film]: 'a film' }, ...me('bell') },
    as('bell', 'feed', 'post', other, 'tide', 'question', '-', 'Does @bell hear the water come back at all?'),
    { typed: ['feed', 'post', place, 'lamp', 'take', film.replaceAll('/', '\\'), 'A sentence much longer than the sixty signs that a label of a post holds, so it is cut'] },
    { typed: ['feed', 'post', place, 'lamp', 'take', '-', 'too short to judge'] },
    { typed: ['feed', 'post', place, 'lamp', 'take', '-', 'a sentence of five words', '--touches', 'nobody,none'] },
    { typed: ['feed', 'post', place, 'lamp', 'take', 'no/film.mp4', 'a sentence of five words'] },
    { typed: ['feed', 'post', 'nowhere', 'lamp', 'take', '-', 'a sentence of five words'] },
    { typed: ['feed', 'post', place, 'a name', 'take', '-', 'a sentence of five words'] },
    { typed: ['feed', 'post', place, 'patron', 'take', '-', 'a sentence of five words'] },
    { typed: ['feed', 'post', place, 'lamp', 'sketch', '-', 'a sentence of five words'] },
    { typed: ['feed', 'post', place, 'lamp'] },
    { typed: ['feed'] },
    { typed: ['feed', 'shout', 'lamp'] },
    { ...as('lamp', 'feed', 'comment', 'bell', 'rope-light-1', ' the rope @rope-light reads  well ', '--at', '12'), wanted: { files: 'a whole second is written as 12 and not as 12.0; both read it alike' } },
    { typed: ['feed', 'comment', 'director', 'bell-1', 'agreed, @bell', '--at=3.25'] },
    { typed: ['feed', 'comment', 'rope-light', 'rope-light-1', 'thank you both', '--to', 'bell-1'] },
    { typed: ['feed', 'comment', 'lamp', 'rope-light-1', 'x', '--to', 'tide-1'] },
    { typed: ['feed', 'comment', 'lamp', 'nobody-9', 'x'] },
    { typed: ['feed', 'comment', 'lamp', 'rope-light-1', '  '] },
    { typed: ['feed', 'comment', 'lamp', 'rope-light-1', 'x', '--at', 'late'] },
    as('lamp', 'feed', 'waiting', 'rope-light'),
    { typed: ['feed', 'waiting', 'rope-light'] },
    { typed: ['feed', 'waiting', 'bell', '--all'] },
    { typed: ['feed', 'waiting', 'sound-2', '--all'] },
    { typed: ['feed', 'open', 'rope-light', 'bell-1'] },
    { typed: ['feed', 'open', 'bell', 'rope-light-1'] },
    { typed: ['feed', 'open', 'bell', 'rope-light-1'] },
    { typed: ['feed', 'open', 'a name', 'rope-light-1'] },
    { typed: ['feed', 'open', 'bell', 'nobody-9'] },
    { typed: ['feed', 'took', 'rope-light', 'bell-1'] },
    { typed: ['feed', 'took', 'rope-light', 'rope-light-1'] },
    { typed: ['feed', 'open', 'bell', 'bell-1'] },
    { typed: ['feed', 'sleep', 'bell', place, ' until  the film\nis there — 更 '] },
    { typed: ['feed', 'sleep', 'bell', place] },
    { typed: ['feed', 'comment', 'bell', 'tide-1', 'awake again'] },
    { typed: ['feed', 'sleep', 'bell', '-'] },
    { typed: ['feed', 'leave', 'bell', `${place}/`] },
    { typed: ['feed', 'leave', 'bell', 'nowhere'] },
    { typed: ['feed', 'waiting', 'bell'], before: { [`${p.pages.own}/news/bell.json`]: '{"told": ["lamp-1"], "woke": "2027-01-01T00:00:00"}' } },
    { typed: ['feed', 'follow', 'late', place], before: { [feedOf(p, place)]: broken, [talkOf(p, place)]: '' } },
    { typed: ['feed', 'waiting', 'late'] },
    { typed: ['feed', 'waiting', 'old', '--all'] },
    { typed: ['feed', 'open', 'old', 'old-1'] },
    { typed: ['feed', 'post', place, 'old', 'study', '-', 'the last line had no end'] },
    { typed: ['feed', 'waiting', 'bell'], before: { [toldOf(p, 'bell')]: '{broken' } },
    as('bell', 'feed', 'leave', 'other', place),
  ];
};
export default runs;
