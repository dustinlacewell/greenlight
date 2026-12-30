import { newestGate } from '../../core/formats/gates.ts';
import { count, top } from '../../core/formats/pages.ts';
import { sent, sentLine, withSent } from '../../core/formats/sent.ts';
import { flat } from '../../core/formats/text.ts';
import { clockText } from '../../core/formats/times.ts';
import { at, fileNamed, page } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { markOf } from '../../core/store/files.ts';
import { changePage, TEXT } from '../../core/store/page.ts';
import { maybe } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { handInOf } from '../hand-ins.ts';
import * as masters from '../masters.ts';
import * as sight from '../sight.ts';
import { waiting } from '../waiting.ts';

const about = `    greenlight sent FILE "what it is, where it stands in the film"
    greenlight sent                       what waits for the patron's word

A choice between two or three: send them one after the other with notes that begin with \`Option 1: Name.\`, \`Option 2: Name.\``;

const TITLE = top('what was shown to the patron, newest first', 'argued', 'checked', 'written by greenlight as it happened', 'Shown to the patron');

export default command({
  about,
  takes: { file: maybe(), note: maybe() },
  async run(desk, { file, note }) {
    const { production: p, now, say, folder } = desk;
    if (!file) {
      for (const s of waiting(p)) say(`${s.at}  ${s.file}  ${s.note}`);
      return;
    }
    const name = fileNamed(p, file, folder);
    const said = flat(note ?? '');
    refuse(desk, name, said);
    const line = sentLine({ at: clockText(now()), file: name, mark: markOf(at(p, name)), note: said });
    await changePage(at(p, p.pages.sent), TEXT, (text) => withSent(text || TITLE, line));
    for (const words of masters.sayItToo(p, name)) say(`Say this too: ${words}`);
    say(`${name} lies before ${p.settings.patron}. Say so in one short message: what it is and what one sees. A fault you know of is mended first, not told.`);
  },
});

/** Every check, in the order in which a maker can mend what it says. */
function refuse(desk: Desk, name: string, note: string): void {
  const p = desk.production;
  if (count(note) < 5) throw new Refused('Say in plain words what it is and where it stands in the film.');
  const before = sent(page(p, p.pages.sent)).find((s) => s.file === name);
  if (before && before.mark !== markOf(at(p, name))) {
    throw new Refused(`${name} was shown on ${before.at} and is another file now. What was shown is never written over: give the new one a new name.`);
  }
  if (before) throw new Refused(`${name} was shown already, on ${before.at}.`);
  if (!handInOf(desk, name)) throw new Refused(`It was not handed in. Its maker looks back first: greenlight hand-in JOB ${name}`);
  const lost = masters.shut(p, name);
  if (lost.length) throw new Refused(['Not everything that was won is still there:', ...lost].join('\n- '));
  if (!newestGate(page(p, p.pages.gates), 'show', name)?.isOpen) throw new Refused(`The gate is not open. First: greenlight gate show ${name}`);
  const no = sight.shut(p, name);
  if (no) throw new Refused(no);
}
