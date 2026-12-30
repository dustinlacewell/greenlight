import { page } from '../../../core/production.ts';
import type { Run, Runs } from './runs.ts';

/** The Python reckons ages by the true time and ours by the clock it is given, so here a file is old at once (`days`: 0) or never. */
const runs: Runs = (p) => {
  const set = JSON.parse(page(p, 'greenlight.json')) as object;
  const settings = (more: object): Record<string, string> => ({ 'greenlight.json': JSON.stringify({ ...set, ...more }) });
  const files = (...names: string[]): Record<string, string> => Object.fromEntries(names.map((name) => [name, `the file ${name}`]));
  const scratch = files('cache/a.bin', 'cache/Zulu.bin', 'cache/Sub/b.png', 'cache/sub/deeper/c.txt', 'cache/greenlight/own.json', 'cache/greenlight/deep/more', 'cache/named/x.png',
    'cache/named/y/z.png', 'cache/one.png', 'cache/one.pngs', 'cache/rénders/nacht-1.mp4', 'cache/loved.png', 'cache/copy.png', 'cache/cut/shot.mp4', 'cache/film/other.mp4');
  const work = `${page(p, p.pages.work)}\nSee \`cache/named/\`, cache/one.png. And (cache/rénders)!\n`;
  const kept = {
    ...scratch,
    [p.pages.work]: work,
    [p.pages.hearts]: JSON.stringify([{ file: 'cache/loved.png', hash: '0'.repeat(12), at: '2026-12-01 10:00', copy: 'cache/copy.png' }]),
    [p.pages.cut]: JSON.stringify({ version: 2, stands: { a: 'cache/cut/shot.mp4', b: 'cache/film/' } }),
    'studio/outside.txt': 'not in the cache',
    ...settings({ sweep: { days: 0 } }),
  };
  // Pages that git keeps, taken for the cache: nothing of them may go.
  const pages = ['studio/knowledge/tides/thesis.md', 'studio/knowledge/tides/slack-water.md'];
  const asCache = { ...Object.fromEntries(pages.map((name) => [name, page(p, name)])), ...files('studio/knowledge/tides/new.bin', 'studio/knowledge/other/more.bin') };
  const broken = (laid: Record<string, string>): Run => ({ typed: ['sweep', '--do'], before: { ...scratch, ...laid }, wanted: { stderr: 'a broken page is told in a sentence, where the Python falls with its trace' } });
  return [
    { typed: ['sweep'] },
    { typed: ['sweep', '--do'] },
    { typed: ['sweep'], before: kept },
    { typed: ['sweep', '--do'], before: settings({ sweep: { days: 100_000 } }) },
    { typed: ['sweep'], before: settings({ sweep: { days: 0.0 } }) },
    { typed: ['sweep', 'all'] },
    { typed: ['sweep', '--do'] },
    { typed: ['sweep', '--do'] },
    { typed: ['sweep', '--d'], before: { ...files('cache/again/new.bin'), [p.pages.swept]: '# Swept\r\n\r\n- an older line without its end' } },
    { typed: ['sweep', '--do'], before: { ...asCache, ...settings({ sweep: { days: 0 }, paths: { cache: 'studio/knowledge' } }) } },
    broken({ ...settings({ sweep: { days: 0 } }), [p.pages.cut]: '{"stands": ' }),
    broken({ [p.pages.cut]: '{"stands": ["a"]}' }),
    broken({ [p.pages.cut]: '[]' }),
    broken({ [p.pages.cut]: '', [p.pages.hearts]: '{"broken' }),
    { typed: ['sweep'], before: { ...scratch, [p.pages.cut]: '{"version": 2}', [p.pages.hearts]: '' } },
  ];
};
export default runs;
