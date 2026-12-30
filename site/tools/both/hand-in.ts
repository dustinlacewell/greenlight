import { begunLine } from '../../../core/formats/begun.ts';
import { clockText } from '../../../core/formats/times.ts';
import { areaNames, departmentNames, lookBackOf, page, pieceNames } from '../../../core/production.ts';
import type { Runs } from './runs.ts';

const runs: Runs = (p, now) => {
  const area = areaNames(p)[0];
  const place = `${area}/${pieceNames(p, area)[0]}`;
  const [one] = departmentNames(p);
  const film = `${p.paths.output}/${place}/fall-9.mp4`;
  const still = `${p.paths.output}/${place}/fäll still.png`;
  const begun = `${page(p, p.pages.begun).replace(/\n*$/, '\n')}${begunLine({ at: clockText(new Date(+now - 3_600_000)), job: 'rope', place, departments: [one] })}`;
  const back = lookBackOf(p, 'rope');
  const changed = `${p.paths.departments}/sound/handbook/a-new-page.md`;
  const card = `${p.paths.stock}/sound/new-thing/card.md`;
  const whole = (more: string): string => `# rope\n\n1. **What happened:** ${more}\n2. **Changed:** changed: \`${changed}\`\n\nWon: a rope that goes tight slowly -> kept: \`${card}\`\n\nWe learned that it is so, so from now on we do it.\n`;
  const poor = '# rope\n\n1. **What happened:** again.\n\nNothing new: all of it was known to us from before, truly.\nNothing won: there was no time to keep anything of it at all.\n\n**We learned** nothing at all, so from now on we "go on".\n';
  return [
    { typed: ['hand-in'] },
    { typed: ['hand-in', 'rope'] },
    { typed: ['hand-in', 'rope', film], before: { [film]: 'a film' } },
    { typed: ['hand-in', 'rope', film], before: { [p.pages.begun]: begun, [back]: null } },
    { typed: ['hand-in', 'rope'] },
    { typed: ['hand-in', 'rope', film], before: { [back]: whole('it went well.') } },
    { typed: ['hand-in', 'rope', film, still.replaceAll('/', '\\')], before: { [still]: 'a still', [changed]: 'a page, größer\n\nof three lines\n', [card]: 'a card\n' } },
    { typed: ['hand-in', 'rope'] },
    { typed: ['hand-in'] },
    { typed: ['hand-in', 'rope', film] },
    { typed: ['hand-in', 'rope', film], before: { [back]: whole('it went well once more.') } },
    { typed: ['hand-in', 'rope', film], before: { [back]: poor } },
    { typed: ['hand-in', 'rope'] },
    { typed: ['hand-in'] },
    { typed: ['hand-in', 'rope', 'no/film.mp4'] },
    { typed: ['hand-in', 'rope', '../outside.mp4'] },
    { typed: ['hand-in', ''] },
  ];
};
export default runs;
