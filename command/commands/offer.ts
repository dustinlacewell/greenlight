import { basename, dirname, join, resolve } from 'node:path';
import { begun } from '../../core/formats/begun.ts';
import { notes } from '../../core/formats/notes.ts';
import { faults } from '../../core/formats/pages.ts';
import { tidy, under } from '../../core/formats/paths.ts';
import { areaNames, at, departmentNames, fileNamed, page, type Production } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { leaks, telling, withOrigin } from '../../core/rules/offer.ts';
import { isFile, isFolder, namesIn, read } from '../../core/store/files.ts';
import { writeWhole } from '../../core/store/whole.ts';
import { option, word } from '../args.ts';
import { command } from '../command.ts';
import { allVerdicts } from '../waiting.ts';

const about = `    greenlight offer studio/departments/sound/handbook/a-heavy-thing-lands.md
    greenlight offer PAGE --to PATH/TO/greenlight/craft

Says no while a name of the film, a person, a path, a day or words of the patron stand in it.
A lesson that needs the film to be understood is told as an invented example.`;

export default command({
  about,
  takes: { page: word(), to: option('the folder craft/ of your checkout of Greenlight') },
  run({ production: p, folder, say }, { page: typed, to }) {
    const name = fileNamed(p, typed, folder);
    const { department, kind } = placeOf(p, name);
    const text = page(p, name);
    refuseWhatSticks(p, name, department, text);
    const craft = to ? tidy(to) : p.craft;
    mustBeCheckout(resolve(folder, craft));
    const target = under(craft, `${department}/${kind}/${basename(name)}`);
    const full = resolve(folder, target);
    const offered = withOrigin(text);
    const wasThere = isFile(full);
    if (wasThere && read(full) === offered) throw new Refused(`The shared craft has this very page: ${target}`);
    writeWhole(full, offered);
    say(`${wasThere ? 'changed' : 'new'}: ${target}\nRead it once more as a stranger. This check knows names, not stories. Then open a pull request.`);
  },
});

function placeOf(p: Production, name: string): { department: string; kind: string } {
  const home = `${p.paths.departments}/`;
  const [department, kind, file, ...deeper] = name.startsWith(home) ? name.slice(home.length).split('/') : [];
  if (!file || deeper.length || (kind !== 'handbook' && kind !== 'checks')) {
    throw new Refused(`Only a page of a department can be offered: ${home}DEPARTMENT/handbook/PAGE.md or .../checks/PAGE.md`);
  }
  return { department, kind };
}

function refuseWhatSticks(p: Production, name: string, department: string, text: string): void {
  const said = [...allVerdicts(p), ...notes(page(p, p.pages.notes))].map((one) => one.words);
  const problems = [
    ...leaks(text, telling(namesOfFilm(p), departmentNames(p)), said).map((leak) => `line ${leak.line}: ${leak.what}: ${leak.words}`),
    ...faults(text).map((fault) => `the page ${fault}`),
  ];
  if (!problems.length) return;
  const own = `${p.pages.inThisFilm}/${department}.md`;
  throw new Refused([`${name} still belongs to your film. What holds only for it goes into ${own}:`, ...problems].join('\n'));
}

/** The film, its people, its areas, their pieces and the jobs. */
function namesOfFilm(p: Production): string[] {
  const places = areaNames(p).flatMap((area) => [area, ...namesIn(at(p, p.paths.areas, area)).filter((piece) => isFolder(at(p, p.paths.areas, area, piece)))]);
  return [p.settings.name, p.settings.patron, basename(p.root), ...places, ...begun(page(p, p.pages.begun)).map((b) => b.job)];
}

/** An installed copy lies in a folder `greenlight` too, and what is written there is lost. */
function mustBeCheckout(craft: string): void {
  const top = dirname(craft);
  const installed = basename(top) === 'greenlight' && !['pyproject.toml', '.git'].some((mark) => isFile(join(top, mark)) || isFolder(join(top, mark)));
  if (!isFile(join(craft, 'production/department.md')) || installed) {
    throw new Refused('Where is your checkout of Greenlight? greenlight offer PAGE --to PATH/TO/greenlight/craft');
  }
}
