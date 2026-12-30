import { existsSync } from 'node:fs';
import { filled, flat } from '../../core/formats/text.ts';
import { areaOrder, HEADINGS, pieceLine, pieces, titleOf, withArea, withPiece } from '../../core/formats/way.ts';
import { at, departmentNames, ideaOf, page, talkOf, wayOf, wonOf, type Production } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { isFile } from '../../core/store/files.ts';
import { changePage, TEXT } from '../../core/store/page.ts';
import { writeWhole } from '../../core/store/whole.ts';
import { oneOf, word } from '../args.ts';
import { command } from '../command.ts';
import { DEPARTMENT, IDEA, MASTER, STOCK, TALK, WAY, WON } from '../forms.ts';

const about = `    greenlight new area harbour "The sea goes out and does not come back."
    greenlight new piece harbour/first-boat "A rope goes tight, and a boat lies down on its side."
    greenlight new department puppets "How does a thing without a face show what it wants?"
    greenlight new stock sound/rope-goes-tight "a rope that goes tight in half a second"
    greenlight new master boat "the boat that lies down in the mud"`;

const KINDS = ['area', 'piece', 'department', 'stock', 'master'] as const;

export default command({
  about,
  takes: { kind: word('', oneOf(KINDS)), name: word('small letters, digits, dashes'), sentence: word('what it is, in one plain sentence') },
  async run({ production, say }, { kind, name, sentence }) {
    const wanted = kind === 'piece' || kind === 'stock' ? 2 : 1;
    const parts = name.split('/');
    if (parts.length !== wanted || !parts.every((part) => /^[a-z0-9][a-z0-9-]*$/.test(part))) {
      throw new Refused(`A name is made of small letters, digits and dashes${wanted === 2 ? '; here two of them: AREA/PIECE or KIND/NAME.' : '.'}`);
    }
    const made = await LAY_DOWN[kind](production, name, flat(sentence));
    say(made.map((path) => `laid down: ${path}`).join('\n'));
  },
});

/** Gives every page it made or changed, from the top. */
type LayDown = (p: Production, name: string, sentence: string) => string[] | Promise<string[]>;
const LAY_DOWN: Record<(typeof KINDS)[number], LayDown> = { area, piece, department, stock, master };

function lay(p: Production, path: string, form: string, values: Record<string, string>): string {
  if (existsSync(at(p, path))) throw new Refused(`${at(p, path)} is there already.`);
  writeWhole(at(p, path), filled(form, values));
  return path;
}

async function area(p: Production, name: string, sentence: string): Promise<string[]> {
  const made = [lay(p, wayOf(p, name), WAY, { name, title: titleOf(name), sentence }), lay(p, wonOf(p, name), WON, { name })];
  const { work } = p.pages;
  if (areaOrder(page(p, work)).some((a) => a.area === name)) return made;
  await changePage(at(p, work), TEXT, (text) => withArea(text, name, sentence));
  return [...made, work];
}

async function piece(p: Production, name: string, sentence: string): Promise<string[]> {
  const [areaName, pieceName] = name.split('/');
  const way = wayOf(p, areaName);
  if (!isFile(at(p, way))) throw new Refused(`There is no area \`${areaName}\`: greenlight new area ${areaName} "what happens there"`);
  const title = titleOf(pieceName);
  const made = [lay(p, ideaOf(p, name), IDEA, { name, title, sentence, patron: p.settings.patron }), lay(p, talkOf(p, name), TALK, { name })];
  const row = { piece: pieceName, name: title, seconds: 10, state: 'planned' as const, happens: sentence.replaceAll('|', '/') };
  await changePage(at(p, way), TEXT, (text) => {
    if (pieces(text).some((one) => one.piece === pieceName)) return text;
    return withPiece(text, row) ?? `${text.replace(/\n+$/, '')}\n\n| ${HEADINGS.join(' | ')} |\n|---|---|---|---|---|\n${pieceLine(row)}\n`;
  });
  return [...made, way];
}

function department(p: Production, name: string, question: string): string[] {
  if (departmentNames(p).includes(name)) throw new Refused(`There is a department ${name} already.`);
  return [lay(p, `${p.paths.departments}/${name}/department.md`, DEPARTMENT, { name, title: titleOf(name), question })];
}
function stock(p: Production, name: string, what: string): string[] {
  return [lay(p, `${p.paths.stock}/${name}/card.md`, STOCK, { what, title: titleOf(name.split('/')[1]) })];
}
function master(p: Production, name: string, what: string): string[] {
  return [lay(p, `${p.paths.masters}/${name}.md`, MASTER, { what, title: titleOf(name) })];
}
