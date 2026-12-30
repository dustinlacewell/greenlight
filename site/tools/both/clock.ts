import { clockText } from '../../../core/formats/times.ts';
import { areaNames, feedOf, page, pieceNames, toldOf } from '../../../core/production.ts';
import { sentLine } from '../../../core/formats/sent.ts';
import type { Runs } from './runs.ts';

const DAY = 86_400_000;
const runs: Runs = (p, now) => {
  const settings = (more: object): string => JSON.stringify({ ...JSON.parse(page(p, 'greenlight.json')), ...more });
  const heard = (used: number, five: object | null): string => JSON.stringify({ at: +now - 60_000, week: { used, resets: +now + 3 * DAY }, five });
  const allowance = `${p.pages.own}/allowance.json`;
  const at = (days: number): string => clockText(new Date(+now + days * DAY));
  const area = areaNames(p)[0];
  const place = `${area}/${pieceNames(p, area)[0]}`;
  const film = `${p.paths.output}/${place}/a-new-one.mp4`;
  return [
    { typed: ['clock'] },
    { typed: ['clock', '--all'] },
    { typed: ['clock', '--al'] },
    { typed: ['clock', '--none'] },
    { typed: ['clock', 'more'] },
    { typed: ['clock', '--help'] },
    { typed: ['clock', '--all'], before: { [allowance]: heard(41.5, null) } },
    { typed: ['clock'], before: { [allowance]: heard(97.5, { used: 85, resets: +now + 2 * 3_600_000 }) } },
    { typed: ['clock'], before: { [allowance]: heard(12, { used: 100, resets: +now + 3_600_000 }) } },
    { typed: ['clock'], before: { [allowance]: '{broken' } },
    { typed: ['clock'], before: { [allowance]: null, 'greenlight.json': settings({ since: '', week: { starts: at(-2), ends: at(3), from: 0, aim: 96 } }) } },
    { typed: ['clock', '--all'], before: { [p.pages.pace]: '| 2027-03-02 14:05 | 10 % | 12 % | on the line |\n', 'greenlight.json': settings({ since: at(-1), patron: 'Ada Ünal', name: 'Ein Film — zwei' }) } },
    {
      typed: ['clock', '--all'],
      before: {
        [film]: 'a film',
        [p.pages.sent]: page(p, p.pages.sent).replace(/^- /m, () => `${sentLine({ at: at(0), file: film, mark: '012345abcdef', note: 'Option 1: it falls' })}- `),
        [p.pages.wants]: `- [ ] ${at(0)} | rope-light | I want "fog"\n- [x] ${at(0)} | rope-sound | signed\n- [ ] ${at(-9)} | old-one | too old\n`,
        [`${p.pages.lookbacks}/zz-new.md`]: '---\nwhat: x\n---\n- [ ] production: look at this\n- [ ] nobody: not an open line\n- [x] production: done -> changed: x.md\n',
        [`${p.pages.handIns}/2027-03-02-140500-rope-light.json`]: JSON.stringify({ job: 'rope-light', at: `${at(0)}:12`, files: [{ path: film, mark: '0' }, { path: 'x.png', mark: '1' }], learned: '', changed: [] }),
        [p.pages.begun]: [1, 2, 3].map((n) => `- ${at(-n)} | job-${n} | ${place} | production\n`).join(''),
        [p.pages.gates]: `# Gates\n\n## ${at(-1)} | hour | 12-02-14 | open\n1. all is well\n`,
        [toldOf(p, 'rope-light')]: '{"follows": []}',
        [feedOf(p, place)]: '',
      },
    },
    { typed: ['clock'], before: { [p.pages.work]: null } },
  ];
};
export default runs;
