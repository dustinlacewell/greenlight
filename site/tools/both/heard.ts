import { createHash } from 'node:crypto';
import { areaNames, pieceNames, verdictsOf } from '../../../core/production.ts';
import type { Runs } from './runs.ts';

const mark = (words: string): string => createHash('sha1').update(words).digest('hex').slice(0, 12);

const runs: Runs = (p) => {
  const area = areaNames(p)[0];
  const piece = `${area}/${pieceNames(p, area)[0]}`;
  const out = `${p.paths.output}/${piece}`;
  const { hearts, notes, sent } = p.pages;
  const loved = [
    { file: `${out}/same.mp4`, hash: mark('the same'), at: '2026-12-01 10:00', copy: 'studio/output/hearts/a.mp4' },
    { file: `${out}/other.mp4`, hash: mark('as it was'), at: '2026-12-01 11:00', copy: 'studio/output/hearts/b.mp4' },
    { file: `${out}/gone.mp4`, hash: mark('gone'), at: '2026-12-01 12:00' },
    { file: 'outside.png', hash: mark('x'), at: '2026-12-01 13:00', copy: 'c.png' },
  ];
  const verdicts = `# Verdicts\n\n## No file\n- **words:** "weiß — 好" (2026-12-01 09:00; on the phone)\n- **verdict:** liked\n- **about:**\n\n## With all\n- **the work:** \`${out}/same.mp4\`\n- **words:** "good" (2026-12-02 09:00; typed)\n- **pictures:** {picture a.png}\n- **verdict:** loved\n- **about:** sound\n- **what came of it:** kept (2026-12-02 10:00)\n\n## Same time\n- **the work:** \`${out}/x.mp4\`\n- **words:** "second" (2026-12-02 09:00; typed)\n- **verdict:** mixed\n- **about:**\n`;
  return [
    { typed: ['heard'] },
    { typed: ['heard', area] },
    { typed: ['heard', piece] },
    { typed: ['heard', `${piece}/`.replace('/', '\\')] },
    { typed: ['heard', 'film'] },
    { typed: ['heard', '-'] },
    { typed: ['heard', 'nowhere'] },
    { typed: ['heard', ''] },
    { typed: ['heard', piece, 'more'] },
    { typed: ['heard'], before: { [hearts]: JSON.stringify(loved), [`${out}/same.mp4`]: 'the same', [`${out}/other.mp4`]: 'another by now' } },
    { typed: ['heard', piece], before: {
      [verdictsOf(p, area)]: verdicts.replaceAll('\n', '\r\n'),
      [notes]: `- [x] 2026-12-01 10:00 | film | All of it -> yes (2026-12-01 11:00)\n- [ ] 2026-12-01 10:00 | ${piece} | here\n- [ ] 2026-12-01 10:00 | ${piece.split('/')[1]} | by its name alone\n- [ ] 2026-12-01 10:00 | elsewhere | not here\n`,
      [sent]: `- 2026-12-01 10:00 | \`${out}/never.mp4\` | abc | Not judged yet, ä\n- 2026-12-01 10:00 | \`${out}/same.mp4\` | abc | Judged\n` } },
    { typed: ['heard', area] },
    { typed: ['heard', 'film'] },
    { typed: ['heard'], before: { [hearts]: null } },
    { typed: ['heard', piece], before: { [hearts]: null, [notes]: null, [sent]: null, [verdictsOf(p, area)]: null } },
    { typed: ['heard'], before: { [hearts]: '[{"file": 1}' }, wanted: { stderr: 'a broken list of hearts is told as such, where the Python fell over it' } },
  ];
};
export default runs;
