import { createHash } from 'node:crypto';
import { areaNames, page, pieceNames } from '../../../core/production.ts';
import type { Run, Runs } from './runs.ts';

const mark = (words: string): string => createHash('sha1').update(words).digest('hex').slice(0, 12);
const note = 'The boat tips, third piece of the harbour';

const runs: Runs = (p) => {
  const area = areaNames(p)[0];
  const home = `${p.paths.output}/${area}/${pieceNames(p, area)[0]}`;
  const [film, picture] = [`${home}/both-1.mp4`, `${home}/both.png`];
  const { sent, gates, handIns } = p.pages;
  const handIn = (file: string, words: string): Record<string, string> => ({ [`${handIns}/${mark(words)}.json`]: JSON.stringify({ job: 'j', at: '2026-12-01 10:00', files: [{ path: file, mark: mark(words) }], changed: [], backMark: '' }) });
  const open = (...files: string[]): Record<string, string> => ({ [gates]: files.map((file) => `## 2026-12-02 15:00 | show | ${file} | open\n1. yes\n`).join('\n') });
  const seen = (verdict: string, more = ''): string => `# First sight\n\n- meant: a boat tips\n- film: \`${film}\` ${mark('a film')}\n- verdict: ${verdict}\n- nobody saw: the rope\n${more}`;
  const page1 = film.replace('.mp4', '.seen.md');
  const send = (extra: Partial<Run> = {}): Run => ({ typed: ['sent', film, note], ...extra });
  return [
    { typed: ['sent'] },
    { typed: ['sent', film] , before: { [film]: 'a film', [picture]: 'a picture' } },
    { typed: ['sent', 'no/such.mp4', note] },
    send(),
    { typed: ['sent', picture, note], before: handIn(picture, 'a picture') },
    { typed: ['sent', picture, ` Option 1:  Name. The   boat — "as it" lies, größer `], before: open(picture) },
    { typed: ['sent', picture, note] },
    { typed: ['sent', picture.replaceAll('/', '\\'), note], before: { [picture]: 'another picture' } },
    send({ before: { ...handIn(film, 'a film'), ...open(film, picture) } }),
    send({ before: { [page1]: seen('no') } }),
    send({ before: { [page1]: seen('partly') } }),
    send({ before: { [page1]: seen('same').replace(mark('a film'), 'abc') } }),
    send({ before: { [page1]: seen('partly', '- goes all the same: the rope comes in the next piece anyway\n'), [`${p.paths.masters}/boat.md`]: '# Boat\n## Must be there\n1. a hull\n2. a rope\n' } }),
    send({ before: { [`${p.paths.masters}/checked/x-${mark('a film')}.json`]: '{"file": "f", "shows": ["boat"], "seen": {"boat 1": {"word": "no", "saw": ""}}, "without": {}}' } }),
    send({ before: { [`${p.paths.masters}/checked/x-${mark('a film')}.json`]: '{"file": "f", "shows": ["boat"], "seen": {"boat 1": {"word": "yes", "saw": ""}}, "without": {"boat 2": "No rope here, it comes later on."}}' } }),
    { typed: ['sent'] },
    { typed: ['sent', picture, note], before: { [sent]: null, [picture]: 'a picture' } },
    { typed: ['sent', picture, note], before: { [sent]: page(p, sent).split('\n- ')[0].replaceAll('\n', '\r\n'), [picture]: 'a picture' } },
    { typed: ['sent', film, note], before: { [gates]: `## 2026-12-02 16:00 | show | ${film} | shut\n1. NO: no\n\n## 2026-12-02 15:00 | show | ${film} | open\n1. yes\n`, [sent]: null } },
    { typed: ['sent', film, note, 'more'] },
  ];
};
export default runs;
