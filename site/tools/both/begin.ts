import { areaNames, feedOf, journalOf, lookBackOf, page, pieceNames, talkOf, verdictsOf } from '../../../core/production.ts';
import type { Run, Runs } from './runs.ts';

const runs: Runs = (p): Run[] => {
  const area = areaNames(p)[0];
  const piece = `${area}/${pieceNames(p, area)[0]}`;
  const { begun, work, notes, sent } = p.pages;
  const { departments, vision, masters } = p.paths;
  const words = (many: number): string => `---\nwhat: a long page\nstate: raw\nbasis: memory\nfrom: x\n---\n# Long\n\n${'sea '.repeat(many)}`;
  const settings = (more: object): string => JSON.stringify({ ...JSON.parse(page(p, 'greenlight.json')), ...more });
  const event = (id: string, place: string, text: string): string => JSON.stringify({ id, when: '2026-12-02T10:00:00', who: 'other', type: 'say', text, place });
  const said = Array.from({ length: 15 }, (_, k) => `## Take ${k}\n- **the work:** \`${p.paths.output}/${k % 2 ? piece : `${area}/elsewhere`}/t${k}.mp4\`\n- **words:** "number ${k} — schön" (2026-12-01 ${String(k + 8).padStart(2, '0')}:00; typed)\n- **verdict:** liked\n- **about:**\n`).join('\n');
  return [
    { typed: ['begin', 'Bad Name', piece, 'sound'] },
    { typed: ['begin', 'boat', 'no/such', 'sound'] },
    { typed: ['begin', 'boat', piece, 'sound', 'puppets', 'ärger'] },
    { typed: ['begin', 'boat', piece] },
    { typed: ['begin', 'boat', piece, 'sound'] },
    { typed: ['begin', 'boat', piece, 'sound', 'light', 'sound'] },
    { typed: ['begin', 'boat', area, 'sound'] },
    { typed: ['begin', 'house', '-', 'production'] },
    { typed: ['begin', 'area-job', `${area}\\`, 'motion', 'production'] },
    { typed: ['begin', 'full', piece, 'sound', 'light'], before: {
      [talkOf(p, piece)]: '# Talk\n',
      [verdictsOf(p, area)]: said,
      [notes]: `- [x] 2026-12-01 10:00 | film | All of it -> yes\n- [ ] 2026-12-01 11:00 | ${piece} | here\n`,
      [sent]: `- 2026-12-02 10:00 | \`${p.paths.output}/${piece}/new.mp4\` | abc | Not judged yet\n`,
      [`${masters}/boat.md`]: '# Boat\nplaces: film\n\n## Must be there\n1. a hull\n',
      [`${departments}/production/handbook/house-rules.md`]: '---\nwhat: rules\n---\nNo smoking.\r\n',
      [`${departments}/sound/handbook/a-heavy-thing-lands.md`]: '# Ours in the place of the shared one\n',
      [`${departments}/sound/checks/ours.md`]: 'No head, only words that say what this page is about and go on for a while to be cut off somewhere.',
      [`${departments}/sound/extra.md`]: '# An extra page\n', [`${departments}/sound/Zeta.md`]: 'what\n',
      [`${departments}/sound/takes/a.md`]: 'a', [`${departments}/sound/takes/deep/b.md`]: 'b', [`${departments}/sound/_hidden/c.md`]: 'c', [`${departments}/sound/Empty/x.txt`]: 'x',
      [`${p.pages.inThisFilm}/sound.md`]: '---\nwhat: here\n---\nIn this film the sea is loud.\n',
      [lookBackOf(p, 'old-job')]: '- [ ] sound: hear the rope\n- [ ] sound and light: both of you\n- [ ] motion: not for you\n- [x] sound: done -> changed: x\n',
      [lookBackOf(p, 'Another')]: '- [ ] light, sound: ten\n'.repeat(1) + Array.from({ length: 12 }, (_, k) => `- [ ] sound: ask ${k}`).join('\n'),
      [feedOf(p, `${area}/elsewhere`)]: `${event('a-1', `${area}/elsewhere`, '@sound listen')}\n${event('a-2', `${area}/elsewhere`, '@sound and @full look')}\n`,
      [feedOf(p, piece)]: `${event('b-1', piece, '@sound here')}\n`,
    } },
    { typed: ['begin', 'full', piece, 'sound'] },
    { typed: ['begin', 'below', `${piece}/code`, 'sound'], before: { [`${p.paths.areas}/${piece}/code/a.txt`]: 'x' } },
    { typed: ['begin', 'long', piece, 'light'], before: { [`${vision}/aaa-long.md`]: words(2000), [`${vision}/bbb-long.md`]: words(2000), [`${vision}/Ccc.md`]: words(5), [`${vision}/wants.md`]: 'not a page of the vision', [journalOf(p, 'light')]: null } },
    { typed: ['begin', 'named', piece, 'light'], before: { 'greenlight.json': settings({ read_whole: ['bbb-long.md', 'none.md', 'Ccc.md'], patron: 'Frau Weiß' }), [`${vision}/bbb-long.md`]: words(4000), [`${vision}/Ccc.md`]: words(5) } },
    { typed: ['begin', 'bare', piece, 'sound'], before: { [begun]: null, [journalOf(p, 'sound')]: null, [notes]: null, [sent]: null } },
    { typed: ['begin', 'unfilled', piece, 'sound'], before: { [work]: '# The work\n\nFILL THIS IN\n' } },
    { typed: ['begin', 'unfilled', '-', 'production'] },
    { typed: ['begin', 'cut', piece, 'sound'], before: { [begun]: '# Begun\r\n\r\n- 2026-12-01 10:00 | cut | - | sound' } },
    { typed: ['begin', 'cut', '-', 'sound'], env: { GREENLIGHT_ME: 'cut' } },
    { typed: ['begin', 'cut', '-', 'motion'] },
    { typed: ['begin', 'waits', piece, 'sound'], env: { GREENLIGHT_ME: 'full' } },
    { typed: ['begin'] },
  ];
};
export default runs;
