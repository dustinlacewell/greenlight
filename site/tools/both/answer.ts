import { blocks } from '../../../core/formats/verdicts.ts';
import { page } from '../../../core/production.ts';
import { signOf } from '../../../core/rules/signs.ts';
import type { Runs } from './runs.ts';

const runs: Runs = (p) => {
  const { notes, lookbacks } = p.pages;
  const lines = ['- [ ] 2026-12-02 14:00 | harbour/first-boat | @3.5s the rope is too thin — 太细了', '- [ ] 2026-12-02 14:01 | harbour | 🙂'.padEnd(60, ' 🙂'), '- [ ] 2026-12-02 14:02 | - | $& and $1 in their words'];
  const asked = ['- [ ] light: warmer on the quay', '- [ ] sound and motion: the splash comes late'];
  const before = { [notes]: `${page(p, notes)}\n${lines.join('\n')}\n`, [`${lookbacks}/both-job.md`]: `# both-job\n\n${asked.join('\n')}\n` };
  const [rope, faces, dollar] = lines.map(signOf);
  const [light, sound] = asked.map(signOf);
  const verdict = `## Open — one\n- **the work:** \`studio/output/harbour/first-boat/tilt-1.mp4\`\n- **words:** "too much, $& and all" (2026-12-02 10:00)\n- **verdict:** mixed\n- **about:**\n`;
  const verdicts = `${p.paths.verdicts}/harbour.md`;
  return [
    { typed: ['answer'], before },
    { typed: ['answer', ''] },
    { typed: ['answer', 'zzzz', 'x'] },
    { typed: ['answer', rope] },
    { typed: ['answer', rope, '   '] },
    { typed: ['answer', rope, '  the rope is\n twice as "thick" now '] },
    { typed: ['answer', rope, 'again'] },
    { typed: ['answer', faces, 'a face $& more'] },
    { typed: ['answer', dollar, '-> with an arrow in it'] },
    { typed: ['answer', light, 'we did it'] },
    { typed: ['answer', light, 'changed: no/such/file.md'] },
    { typed: ['answer', light, `changed: ${notes}, and more`] },
    { typed: ['answer', sound, 'waits: on the patron'] },
    { typed: ['answer'], before: { [verdicts]: `${page(p, verdicts)}\n${verdict}` } },
    { typed: ['answer', signOf(blocks(`${page(p, verdicts)}\n${verdict}`).at(-1)!), 'the hull is heavier'] },
    { typed: ['answer'] },
    { typed: ['answer', 'a', 'b', 'c'] },
    { typed: ['answer', rope, 'x'], before: { [notes]: `${lines[0]}\r\n${lines[0]}\r\n` } },
    { typed: ['answer', faces, 'by \r\n hand'], before: { [notes]: `${lines.join('\r\n')}\r\n` } },
    { typed: ['answer'], before: { [notes]: null, [`${lookbacks}/both-job.md`]: null, [`${p.paths.verdicts}/harbour.md`]: null } },
    { typed: ['answer'], before: { [`${p.paths.verdicts}/harbour.md`]: '## one — `a.mp4`\n\nbroken\n\n## two\n' } },
  ];
};
export default runs;
