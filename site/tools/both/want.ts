import { page } from '../../../core/production.ts';
import type { Runs } from './runs.ts';

const runs: Runs = (p) => {
  const signed = '- [x] 2027-01-01 10:00 | tide | I want the water slower here\n';
  const two = '- [ ] 2027-01-01 10:00 | tide | I want the water slower here\n- [ ] 2027-01-01 10:00 | tide | I want the water slower here\n';
  return [
    { typed: ['want'] },
    { typed: ['want'], before: { [p.pages.wants]: null } },
    { typed: ['want', 'tide', 'I want the water slower here'] },
    { typed: ['want', 'tide', '  Ich möchte, dass das   Meer\n länger schweigt $& 🌊 '] },
    { typed: ['want', 'light-2', 'one two three four five | and a bar'] },
    { typed: ['want', 'tide', 'too short by far'] },
    { typed: ['want', 'tide'] },
    { typed: ['want'] },
    { typed: ['want', '--sign', 'tide'] },
    { typed: ['want', '--sign', 'tide'] },
    { typed: ['want', 'x', 'y', '--sign=light-2'] },
    { typed: ['want', '--sign', 'nobody'] },
    { typed: ['want', '--sign', ''] },
    { typed: ['want', '--sign'] },
    { typed: ['want', 'a', 'b', 'c'] },
    { typed: ['want'], before: { [p.pages.wants]: `# Wants\r\n\r\n${two.replaceAll('\n', '\r\n')}${signed}- [ ] broken line\r\n- [ ] 2027-01-02 11:00 | other | a page without its end` } },
    { typed: ['want', '--sign', 'tide'] },
    { typed: ['want', 'other', 'I want one more line below it'], before: { [p.pages.wants]: `\uFEFF# Wants\n\n- [ ] 2027-01-02 11:00 | other | a page without its end` } },
    { typed: ['want', '--sign', 'other'] },
    { typed: ['want', 'tide', 'I want it on a page that is empty'], before: { [p.pages.wants]: '' } },
    { typed: ['want', 'tide', 'I want it where the page was'], before: { [p.pages.wants]: null } },
    { typed: ['want', 'tide', 'short'], before: { [p.pages.wants]: page(p, p.pages.wants) } },
  ];
};
export default runs;
