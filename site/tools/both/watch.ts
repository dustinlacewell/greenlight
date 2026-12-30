import { areaNames, feedOf, page, pieceNames, verdictsOf } from '../../../core/production.ts';
import type { Run, Runs } from './runs.ts';

const line = (e: Record<string, unknown>): string => `${JSON.stringify(e)}\n`;

const runs: Runs = (p) => {
  const area = areaNames(p)[0];
  const place = `${area}/${pieceNames(p, area)[0]}`;
  const { notes, questions, hearts, own, wants } = p.pages;
  const kept = `${own}/watch.json`;
  const after = (name: string, more: string): string => `${page(p, name).replace(/\n*$/, '\n')}${more}`;
  const look: Run[] = [{ typed: ['watch', '--wait', '0'] }, { typed: ['watch', '--json', '--wait', '0'] }];
  const feed = [
    line({ id: 'keel-1', when: '2027-01-01T10:00:00', who: 'keel', what: 'post', kind: 'test', words: 'The keel now sinks into the mud, and much much further than before' }),
    line({ id: 'patron-1', when: '2027-01-01T10:01:00', who: 'patron', what: 'comment', of: 'keel-1', at: 12.5, words: 'heavier 🌊', pictures: ['in/a.png'] }),
    line({ id: 'patron-2', when: '2027-01-01T10:02:00', who: 'patron', what: 'comment', of: 'keel-1', to: 'patron-1', words: 'viel schwerer' }),
    line({ id: 'patron-3', when: '2027-01-01T10:03:00', who: 'patron', what: 'comment', of: 'nothing-1', words: 'under nothing' }),
  ].join('');
  const more = [
    '- [ ] 2027-01-02 09:00 | harbour/first-boat | @3.5s (0.2,0.4) Heavier [on `a/b.mp4`] {marked a/m.png} {picture in/p.png}',
    '- [x] 2027-01-02 09:01 | film | Langsamer, größer -> done (2027-01-02 10:00)',
    '- [ ] 2027-01-02 09:01 | film | Langsamer, größer',
    '- [ ] 2027-01-02 09:01 | film | Langsamer, größer {of x.png} {answered before: no}', '',
  ].join('\n');
  const verdict = '## Twice\n- **the work:** `out/x.mp4`\n- **words:** "yes" (2027-01-02 12:00; by phone)\n- **verdict:** loved\n\n## Twice\n- **the work:** `out/x.mp4`\n- **words:** "no" (2027-01-02 12:00)\n- **pictures:** {picture in/p.png}\n- **verdict:** refused\n\n## No file\n- **words:** "so" (2027-01-02 12:00)\n- **verdict:** mixed\n\n';
  return [
    ...look,
    { typed: ['watch', '--wait', '0'] },
    { typed: ['watch', '--wait', '0'], before: { [notes]: after(notes, more) } },
    ...look,
    { typed: ['watch', '--wait', '0'], before: { [feedOf(p, place)]: feed, [questions]: after(questions, '\n## 2027-01-02 11:00 | q-abcd1234\n- **question:** Does it come back?\n- **first:** No\n- **second:** Yes\n- **our pick:** 1\n- **about:** film\n- **answer:** Never, größer (2027-01-02 11:05)\n') } },
    { typed: ['watch', '--wait', '0'], before: { [verdictsOf(p, area)]: verdict + page(p, verdictsOf(p, area)), [hearts]: JSON.stringify([{ file: 'out/x.mp4', hash: 'abc', at: '2027-01-02 13:00' }]) } },
    { typed: ['watch', '--wait', '1'], before: { 'intake/a.png': 'x'.repeat(250_000), 'intake/deep/words.md': '---\nwhat: a letter über alles\n---\n# Letter\n', 'intake/.hidden': 'x', 'intake/half.half': 'x', 'intake/Zoo.txt': '', [wants]: 'x' } },
    ...look,
    { typed: ['watch', '--wait', '13'], before: { 'intake/late.png': 'x'.repeat(1_350_000) } },
    { typed: ['watch', '--wait', '1'] },
    { typed: ['watch', '--json', '--wait', '1'] },
    { typed: ['watch', '--wait', '0'], before: { [hearts]: '[{"file": ' } },
    { typed: ['watch', '--json', '--wait', '0'] },
    { typed: ['watch', '--wait', '0'], before: { [hearts]: '[]', [kept]: '[\r\n "of long ago"\r\n]\r\n' } },
    { typed: ['watch', '--wait', '0'], before: { [kept]: '[' }, wanted: { code: BROKEN, stdout: BROKEN, stderr: BROKEN, files: BROKEN } },
    { typed: ['watch', '--wait', '0'], before: { [kept]: '[]' } },
    { typed: ['watch', '--wait', 'long'] },
    { typed: ['watch', 'now'] },
  ];
};
/** The Python stops with a fault of its own where the list of what was handed out is broken. */
const BROKEN = 'a broken list of what was handed out stops the Python; ours tells everything once more and writes it anew';
export default runs;
