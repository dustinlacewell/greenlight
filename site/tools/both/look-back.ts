import { begunLine } from '../../../core/formats/begun.ts';
import { areaNames, craftPages, departmentNames, feedOf, journalOf, lookBackOf, page, pieceNames, toldOf } from '../../../core/production.ts';
import { clockText } from '../../../core/formats/times.ts';
import type { Runs } from './runs.ts';

const line = (e: Record<string, unknown>): string => `${JSON.stringify(e)}\n`;

const runs: Runs = (p, now) => {
  const area = areaNames(p)[0];
  const place = `${area}/${pieceNames(p, area)[0]}`;
  const [one, two] = departmentNames(p);
  const started = clockText(new Date(+now - 3_600_000));
  const begun = `${page(p, p.pages.begun).replace(/\n*$/, '\n')}${begunLine({ at: started, job: 'rope', place, departments: [one] })}`;
  const back = lookBackOf(p, 'rope');
  const own = `${p.paths.departments}/sound/handbook`;
  const known = [...craftPages(p, 'sound', 'handbook').values()].map((full) => full.replaceAll('\\', '/').split(`${p.root.replaceAll('\\', '/')}/`)[1]).find(Boolean);
  const changed = known ?? `${own}/a-new-page.md`;
  const card = `${p.paths.stock}/sound/new-thing/card.md`;
  const whole = [
    '# rope', '', '1. **What happened:** it went well, größer.', `2. **Changed:** changed: \`${changed}\`, ${p.paths.departments}/${one}/journal.md and nothing/there.md.`,
    '3. **Won:**', '', `Won: a rope that goes tight slowly -> kept: \`${card}\``, `- Won: a sound of water under wood -> kept: ${p.paths.stock}/sound/new-thing`, '',
    `- [ ] ${one}: make the water louder`, `- [ ] ${two}, ${one}: and slower, bitte`, `- [ ] ${one} and ${two}: once more`, '- [ ] nobody: nothing', `- [x] ${one}: done already`, '',
    'We learned that it is so, so from now on we do it.', '',
  ].join('\r\n');
  const poor = '# rope\n\n1. **What happened:** it went well.\n\nNothing new: all of it was known to us from before, truly.\nNothing won: there was no time to keep anything of it at all.\n';
  const feed = [
    line({ id: 'rope-1', when: '2027-01-01T10:00:00', who: 'rope', what: 'post', kind: 'take', words: 'the rope is tight now, see for yourself' }),
    line({ id: 'bell-1', when: '2027-01-01T10:01:00', who: 'bell', what: 'comment', of: 'rope-1', words: 'good, größer' }),
    line({ id: 'tide-1', when: '2027-01-01T10:02:00', who: 'tide', what: 'comment', of: 'rope-1', words: 'read this one' }),
    line({ id: 'rope-2', when: '2027-01-01T10:03:00', who: 'rope', what: 'comment', of: 'rope-1', words: 'my own' }),
  ].join('');
  return [
    { typed: ['look-back'] },
    { typed: ['look-back', '--of', one] },
    { typed: ['look-back', '--of', 'nobody'] },
    { typed: ['look-back', '--of', ''] },
    { typed: ['look-back', 'rope'] },
    { typed: ['look-back', 'rope'], before: { [p.pages.begun]: begun, [back]: null } },
    { typed: ['look-back', 'rope'] },
    { typed: ['look-back', 'rope'], before: { [back]: whole } },
    { typed: ['look-back'] },
    { typed: ['look-back', '--of', two] },
    { typed: ['look-back', 'rope'], before: { [changed]: `${page(p, changed)}\nAnd a new line, über all.\n`, [card]: 'a new card\nof two lines\n', [journalOf(p, one)]: 'a new journal\n' } },
    { typed: ['look-back', 'rope'], before: { [back]: poor, [feedOf(p, place)]: feed, [toldOf(p, 'rope')]: '{"opened": ["tide-1"]}' } },
    { typed: ['look-back', 'rope'], before: { [back]: '' } },
    { typed: ['look-back'] },
    { typed: ['look-back', '--of', two] },
    { typed: ['look-back', 'rope', 'more'] },
    { typed: ['look-back', '--of'] },
  ];
};
export default runs;
