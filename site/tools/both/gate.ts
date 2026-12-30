import { gateQuestions } from '../../../core/formats/gates.ts';
import { begun } from '../../../core/formats/begun.ts';
import { clockText } from '../../../core/formats/times.ts';
import { areaNames, checklists, journalOf, lookBackOf, page, pieceNames } from '../../../core/production.ts';
import { read } from '../../../core/store/files.ts';
import type { Run, Runs } from './runs.ts';

const DAY = 86_400_000;
const runs: Runs = (p, now) => {
  const lists = gateQuestions(read(checklists(p)!));
  const answers = (gate: string, first = 'The rope goes first, as they asked'): string[] => lists.get(gate)!.map((_, k) => (k ? `I saw it whole at full size, ${k} times` : first));
  const area = areaNames(p)[0];
  const place = `${area}/${pieceNames(p, area)[0]}`;
  const film = `${p.paths.output}/${place}/fall-1.mp4`;
  const known = begun(page(p, p.pages.begun)).at(-1)?.job ?? 'nobody';
  const at = (days: number): string => clockText(new Date(+now + days * DAY));
  const handbook = `${p.paths.departments}/sound/handbook/both-lands.md`;
  const back = (last: string): string => `---\nwhat: a job\n---\n# Back\n\n1. **What happened:** it fell\n\nchanged: ${handbook}\nWon: a hull that lands -> kept: ${p.paths.stock}/sound/both/card.md\n${last}\n`;
  const asked: Run[] = [...lists.keys()].map((gate) => ({ typed: ['gate', gate] }));
  return [
    { typed: ['gate'] }, { typed: ['gate', 'no-such-gate'] }, ...asked,
    { typed: ['gate', 'hour', '03-02-14', ...answers('hour')] },
    { typed: ['gate', 'hour', '03-02-15', ...answers('hour', 'NO: nobody looked at the film')] },
    { typed: ['gate', 'hour', '03-02-15', ...answers('hour', 'no: small letters,\n  on two   lines')] },
    { typed: ['gate', 'hour', '03-02-16', 'yes', 'no'] },
    { typed: ['gate', 'show', film], before: { [film]: 'no film at all' } },
    { typed: ['gate', 'show', film.replace('.mp4', '.md')], before: { [film.replace('.mp4', '.md')]: 'a page' } },
    { typed: ['gate', 'show', film], before: { 'greenlight.json': JSON.stringify({ ...JSON.parse(page(p, 'greenlight.json')), also: { show: [`python -c "import sys; print('seen', *sys.argv[1:])" {file} 'two words'`, 'no-such-program {file}'] } }) },
      wanted: { stdout: 'a program that is not there is told in our words, not in those of Python and Windows' } },
    { typed: ['gate', 'show', film.replaceAll('/', '\\'), ...answers('show')] },
    { typed: ['gate', 'show', 'no/such.mp4', ...answers('show')] },
    { typed: ['gate', 'show', 'no/such.mp4'] },
    { typed: ['gate', 'review', known, ...answers('review')] },
    { typed: ['gate', 'review', 'never-began', ...answers('review')] },
    // a job from its beginning to the open gate
    { typed: ['gate', 'review', 'both-job', ...answers('review')], before: { [p.pages.begun]: `${page(p, p.pages.begun).trimEnd()}\n- ${at(-1)} | both-job | ${place} | sound light\n` } },
    { typed: ['gate', 'review', 'both-job', ...answers('review')], before: { [lookBackOf(p, 'both-job')]: back('') } },
    { typed: ['gate', 'review', 'both-job', ...answers('review')], before: { [lookBackOf(p, 'both-job')]: back('We learned that it falls twice, so from now on we count.'), [handbook]: 'One line\nand another\n', [`${p.paths.stock}/sound/both/card.md`]: 'what: a hull\n' } },
    { typed: ['gate', 'review', 'both-job', ...answers('review')], before: { [`${p.paths.departments}/sound/department.md`]: `${page(p, `${p.paths.departments}/sound/department.md`)}changed\n`, [lookBackOf(p, 'both-job')]: back('We learned that it falls twice, so from now on we count.').replace(handbook, `${p.paths.departments}/sound/department.md`) } },
    { typed: ['gate', 'review', 'both-job', ...answers('review')], before: {
      [p.pages.wants]: `- [ ] ${at(0)} | both-job | I want fog\n`, [`${p.pages.handIns}/both.json`]: JSON.stringify({ job: 'both-job', at: at(0), files: [], changed: [], backMark: '' }),
      [journalOf(p, 'sound')]: 'What we are after: weight.\n', [journalOf(p, 'light')]: 'What we are after: dusk.\n',
      [`${p.paths.departments}/sound/exam-results.md`]: '| day | who |\n|---|---|\n| 2020-01-01 | a |\n', [`${p.paths.departments}/light/exam/results.md`]: `| ${at(-3).slice(0, 10)} | b |\n` } },
    { typed: ['gate', 'review', 'both-job', ...answers('review')], before: { [`${p.paths.departments}/sound/exam-results.md`]: `| ${at(0).slice(0, 10)} | a |\n` } },
    { typed: ['gate', 'hour', '03-02-17', ...answers('hour')], before: { [p.pages.gates]: null } },
    { typed: ['gate', '-h'] },
  ];
};
export default runs;
