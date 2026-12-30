import { page } from '../../../core/production.ts';
import type { Run, Runs } from './runs.ts';

const PAGE = 'studio/departments/sound/handbook/a-heavy-thing-lands.md';
const CHECK = 'studio/departments/sound/checks/the-ear.md';

const head = (more = ''): string => `---\nwhat: how a heavy thing lands\nstate: argued\nbasis: heard\nfrom: the first boat, 2026\n---\n# A heavy thing\n\n${more}`;
const card = '---\nwhat: the department\n---\n';

/** Without `--to` the command writes into the craft beside itself: every call here names another one. */
const runs: Runs = (p) => {
  const craft = 'shared-craft';
  const crafts = { [`${craft}/production/department.md`]: card, 'other/craft/production/department.md': card, 'greenlight/craft/production/department.md': card };
  const lay = (text: string, name = PAGE): Record<string, string> => ({ [name]: text });
  const leaking = head([
    'Write to someone.else+x@mail.example.org or see https://example.org/a?b=1.',
    'It lay at C:\\Users\\someone\\boat.blend and /home/someone/boat, not `C:/quoted`.',
    'The film studio/output/x/tilt-2.mp4, the code 0123456789abcdef, and 2026-12-02.',
    '🙂🙂 LOW TIDE, low-tide, Low\ttide; the Owner and the owner-like; Harbour, harbourside, first boat, First-Boat, lamp room; sound and light.',
    'As they said: "It tips,\nlike a toy!" And again: it tips like a',
    'toy.',
  ].join('\n'));
  const quiet = head('A rope goes tight before the weight comes. The end of the film is its title.\n\nfrom: a second line like it\n');
  const to = (path: string): string[] => ['offer', PAGE, '--to', path];
  const runs: Run[] = [
    { typed: ['offer'] },
    { typed: ['offer', PAGE, 'more'] },
    { typed: ['offer', PAGE, '--to'] },
    { typed: ['offer', 'no/such.md'], before: crafts },
    { typed: ['offer', '../outside.md'] },
    { typed: ['offer', p.pages.work] },
    { typed: ['offer', 'studio/departments/sound/department.md'] },
    { typed: ['offer', 'studio/departments/sound/work.md'] },
    { typed: ['offer', 'studio/departments/sound/handbook/deeper/a.md'], before: lay(quiet, 'studio/departments/sound/handbook/deeper/a.md') },
    { typed: ['offer', 'studio\\departments\\sound\\handbook\\a-heavy-thing-lands.md'] },
    { typed: ['offer', PAGE], before: lay(leaking) },
    { typed: ['offer', PAGE], before: lay(leaking.replaceAll('\n', '\r\n')) },
    { typed: ['offer', PAGE], before: lay('# No head at all\n\nOn 2027-01-01.\n') },
    { typed: ['offer', PAGE], before: lay('---\nwhat: x\nstate: finished, really\n---\ny\n') },
    { typed: ['offer', PAGE], before: lay(quiet) },
    { typed: ['offer', PAGE] },
    { typed: ['offer', PAGE], before: lay(`${quiet}More of it.\n`) },
    { typed: ['offer', CHECK], before: lay(quiet, CHECK) },
    { typed: to('other/craft') },
    { typed: to('./other//craft/') },
    { typed: to('other') },
    { typed: to('nowhere/craft') },
    { typed: to('greenlight/craft') },
    { typed: to('greenlight/craft'), before: { 'greenlight/pyproject.toml': '[project]\n' } },
    { typed: ['offer', PAGE, '--to='] },
    { typed: ['offer', PAGE], before: { [p.pages.notes]: `${page(p, p.pages.notes)}\n- [ ] 2026-12-02 14:00 | harbour | a rope goes tight before the weight comes\n` } },
  ];
  return runs.map((run) => ({ ...run, env: { GREENLIGHT_CRAFT: craft } }));
};
export default runs;
