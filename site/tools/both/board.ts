import { jobs } from '../../../core/formats/board.ts';
import { clockText } from '../../../core/formats/times.ts';
import { areaNames, feedOf, page, pieceNames, toldOf } from '../../../core/production.ts';
import type { Runs } from './runs.ts';

const runs: Runs = (p, now) => {
  const there = jobs(page(p, p.pages.board))[0]?.who ?? 'nobody';
  const area = areaNames(p)[0];
  const place = `${area}/${pieceNames(p, area)[0]}`;
  const ago = (minutes: number): string => `${clockText(new Date(+now - minutes * 60_000)).replace(' ', 'T')}:00`;
  const event = (id: string, what: object): string => `${JSON.stringify({ id, when: ago(30), who: id.replace(/-\d+$/, ''), ...what })}\n`;
  return [
    { typed: ['board'] },
    { typed: ['board', 'add', 'rope-light', place, '60', 'a still of the', ' rope |  in  the wind '] },
    { typed: ['board', 'add', 'rope-light', place, '60', 'twice'] },
    { typed: ['board', 'add', 'Rope', place, '60', 'a large letter'] },
    { typed: ['board', 'add', 'rope-sound', `/${place}/`, '-5', 'less than nothing'] },
    { typed: ['board', 'add', 'rope-sound', place.replaceAll('/', '\\'), '5', 'the "sound" of ünser Seil'] },
    { typed: ['board', 'add', 'rope-sound-2', 'nowhere/at-all', '5', 'x'] },
    { typed: ['board', 'add', 'rope-sound-3', '../..', '5', 'x'] },
    { typed: ['board', 'add', 'for-all', '-', '5', 'work on the production itself'] },
    { typed: ['board', 'add'] },
    { typed: ['board'], before: { [toldOf(p, 'rope-light')]: JSON.stringify({ asleep: { since: ago(20), place, waits: 'the hull' } }), [toldOf(p, 'for-all')]: JSON.stringify({ asleep: { since: ago(90) } }) } },
    { typed: ['board'], before: { [`${p.pages.own}/news/rope-light.json`]: JSON.stringify({ told: ['x-1'], woke: ago(3) }) } },
    { typed: ['board', 'rope-light', 'parked'] },
    { typed: ['board', 'rope-light', 'at  work | again'] },
    { typed: ['board', 'rope-sound', 'waits'] },
    { typed: ['board', there, 'taken'] },
    { typed: ['board', 'no-such-job', 'taken'] },
    { typed: ['board', 'rope-light'] },
    { typed: ['board', 'rope-light', 'a', 'b'] },
    { typed: ['board', 'add', '--help'] },
    { typed: ['board'] },
    // what waits for the maker of the shell stands beneath every answer
    {
      typed: ['board'], env: { GREENLIGHT_ME: 'rope-light' },
      before: {
        [toldOf(p, 'rope-light')]: JSON.stringify({ follows: [place], names: ['sound'] }),
        [feedOf(p, place)]: event('rope-light-1', { what: 'post', kind: 'test', file: 'studio/a.mp4', words: 'the rope goes first now' })
          + event('ünal-1', { what: 'comment', of: 'rope-light-1', words: 'it falls too fast, I think' }) + 'broken\n'
          + event('patron-1', { what: 'comment', of: 'rope-light-1', words: '@sound listen' }) + event('hull-1', { what: 'post', kind: 'previz', words: 'a hull' }),
      },
    },
    { typed: ['board'], env: { GREENLIGHT_ME: 'rope-light' } },
    { typed: ['board', 'x', 'y'], env: { GREENLIGHT_ME: 'rope-light' } },
    { typed: ['board'], env: { GREENLIGHT_ME: '../out' } },
    // a page with the line ends of Windows, and none at its end
    { typed: ['board', 'crlf', 'back'], before: { [p.pages.board]: `# Board\r\n\r\n| place | stage | who | began | minutes | what it hands over |\r\n|---|---|---|---|---|---|\r\n| ${place} | taken | crlf | ${clockText(now)} | 5 | x |` } },
    { typed: ['board', 'add', 'first-one', place, '7', 'on a page that is not there'], before: { [p.pages.board]: null } },
  ];
};
export default runs;
