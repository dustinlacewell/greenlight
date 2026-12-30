import { gateQuestions, gateText, shutAt } from '../../core/formats/gates.ts';
import { isFilm } from '../../core/formats/kinds.ts';
import { top } from '../../core/formats/pages.ts';
import { flat } from '../../core/formats/text.ts';
import { clockText } from '../../core/formats/times.ts';
import { at, checklists, fileNamed } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { faults } from '../../core/rules/gates.ts';
import * as looking from '../../core/rules/looking.ts';
import { read } from '../../core/store/files.ts';
import { changePage, TEXT } from '../../core/store/page.ts';
import { linesOf } from '../also.ts';
import { any, maybe } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { unready } from '../unready.ts';
import { lookOver } from '../video/look-over.ts';

const about = `    greenlight gate                            the gates there are
    greenlight gate review                     its questions
    greenlight gate review JOB "..." "..."     the answers, one for each question; one that begins with NO: shuts the gate

\`review\` also looks whether the maker began, wanted something, looked back, and truly changed a page or a tool.
\`greenlight gate show FILM\` also says what machines see in the film, before you answer.
The name for \`show\` is the path of the file: nothing is sent to the patron without that gate.`;

const TITLE = top("the director's answers at each gate, newest first", 'raw', 'checked', 'written by greenlight gate', 'Gates');

export default command({
  about,
  takes: { gate: maybe(), name: maybe('a job, a file, or an hour'), answers: any('one for each question') },
  run(desk, { gate, name: typed, answers: given }) {
    const { production: p, say, folder } = desk;
    const page = checklists(p);
    const lists = gateQuestions(page ? read(page) : '');
    const asked = lists.get(gate ?? '');
    if (!gate || !asked) {
      say(`gates: ${[...lists.keys()].join(', ')}\ngreenlight gate GATE asks`);
      return gate ? 1 : 0;
    }
    if (!given.length || !typed) return ask(desk, gate, asked, typed);
    const name = gate === 'show' ? fileNamed(p, typed, folder) : typed;
    const answers = given.map(flat);
    const why = [...faults(asked, answers), ...(gate === 'review' ? unready(desk, name) : [])];
    if (why.length) throw new Refused(why.join('\n'));
    return answer(desk, gate, name, answers);
  },
});

function ask(desk: Desk, gate: string, asked: string[], name?: string): void {
  desk.say(asked.map((question, k) => `${k + 1}. ${question}`).join('\n'));
  if (gate === 'show' && name) desk.say(['\nWhat the machines see in it:', ...machines(desk, name)].join('\n'));
}

/** The production's own programs (`also.show`), else the one that every film can be asked by. */
function machines(desk: Desk, typed: string): string[] {
  const { production: p, folder, run } = desk;
  const file = fileNamed(p, typed, folder);
  if (!isFilm(file)) return ['It is no film: look at it at its full size.'];
  const own = p.settings.also.show;
  if (own.length) return own.flatMap((program) => linesOf(desk, program, { file }));
  return lookOver(run, looking, at(p, file)).map(([good, said]) => `${good ? 'well' : 'LOOK'}  ${said}`);
}

async function answer({ production: p, now, say }: Desk, gate: string, name: string, answers: string[]): Promise<number> {
  const entry = gateText({ at: clockText(now()), gate, name, answers });
  await changePage(at(p, p.pages.gates), TEXT, (text) => onTop(text || TITLE, entry));
  const shut = shutAt(answers);
  say(shut.length ? `${gate} ${name}: SHUT at ${shut.join(', ')}. Mend it, then answer again.` : `${gate} ${name}: open`);
  return shut.length ? 1 : 0;
}

const HEADING = '# Gates\n';
function onTop(page: string, entry: string): string {
  const [head, ...rest] = page.split(HEADING);
  return `${head}${HEADING}\n${entry}\n${rest.join(HEADING).trimStart()}`;
}
