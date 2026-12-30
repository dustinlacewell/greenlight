import { areaNames, page, pieceNames, wayOf } from '../../../core/production.ts';
import type { Runs } from './runs.ts';

const runs: Runs = (p) => {
  const area = areaNames(p)[0];
  const piece = pieceNames(p, area)[0];
  const { work, board, inThisFilm } = p.pages;
  const way = wayOf(p, area);
  const table = `| piece | name | seconds | state | what happens |\n|---|---|---|---|---|\n| ${piece} | A | 3 | Planned | x |\n| gone | B | 3 | done | x |\n| later | C | 3 | planned | x |\n| odd | D | 3 | stäte | x |\n| blank | E | 3 |  | x |\n| off | F | 3 | dropped | x |\n`;
  const master = '# Boat\nprogram: studio/no-program.py\npicture: `studio/vision/the-work.md`\nplaces: film\n\n## Must be there\n1. a hull\n';
  const words = '# Words\n\n## Things\n\n| thing | also | see | first |\n|---|---|---|---|\n| boat | barge | rope, hull | no/such.md, sound, studio/vision/the-work.md, sound/wet-rope |\n\n## Signs\n\n| what you see | cause | first |\n|---|---|---|\n| flicker | noise | gone.md |\n';
  return [
    { typed: ['place'] },
    { typed: ['place', '--heads'] },
    { typed: ['place'], before: { [`${inThisFilm}/nobody.md`]: 'words', [`${inThisFilm}/sound.md`]: 'words', [`${inThisFilm}/how-it-works.md`]: 'words', [`${inThisFilm}/Ärger.MD`]: 'words' } },
    { typed: ['place'], before: { [work]: '# The work\r\n\r\n1. nowhere: A place.\r\n2. `other`: Another.\r\n' } },
    { typed: ['place'], before: { [way]: table } },
    { typed: ['place'], before: { [way]: '# No table at all' } },
    { typed: ['place'], before: { [board]: '| place | stage | who | began | minutes | hands over |\n|---|---|---|---|---|---|\n| no/where | at work | one | 2026-12-01 10:00 | 5 | x |\n| - | at work | two | 2026-12-01 10:00 | 5 | x |\n| no/where | taken | three | 2026-12-01 10:00 | 5 | x |\n' } },
    { typed: ['place'], before: { [`${p.paths.masters}/boat.md`]: master, [`${p.paths.masters}/not-one.md`]: 'program: nothing' } },
    { typed: ['place'], before: { [p.paths.words]: words } },
    { typed: ['place', '--heads'], before: { [`${p.paths.knowledge}/x/no-head.md`]: 'words', [`${p.paths.stock}/a.md`]: '---\nwhat: x\nstate: nonsense\n---\n', [`${p.paths.vision}/deep/Bad.MD`]: '---\nwhat: ü\n---\n' } },
    { typed: ['place'], before: { [way]: page(p, way) } },
    { typed: ['place', '--head'] },
    { typed: ['place', 'x'] },
    { typed: ['place', '-h'] },
  ];
};
export default runs;
