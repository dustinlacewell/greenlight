/** Lays down the pages of a new area, piece, department, thing in stock or master. Each gives every page it made or changed, from the top; none writes over one. */
import { existsSync } from 'node:fs';
import { filled } from '../core/formats/text.ts';
import { areaOrder, HEADINGS, pieceLine, pieces, titleOf, withArea, withPiece } from '../core/formats/way.ts';
import { at, departmentNames, ideaOf, page, talkOf, wayOf, wonOf, type Production } from '../core/production.ts';
import { Refused } from '../core/refused.ts';
import { isFile } from '../core/store/files.ts';
import { changePage, TEXT } from '../core/store/page.ts';
import { writeWhole } from '../core/store/whole.ts';
import { DEPARTMENT, IDEA, MASTER, STOCK, TALK, WAY, WON } from './forms.ts';

function lay(p: Production, path: string, form: string, values: Record<string, string>): string {
  if (existsSync(at(p, path))) throw new Refused(`${at(p, path)} is there already.`);
  writeWhole(at(p, path), filled(form, values));
  return path;
}

export async function area(p: Production, name: string, sentence: string): Promise<string[]> {
  const made = [lay(p, wayOf(p, name), WAY, { name, title: titleOf(name), sentence }), lay(p, wonOf(p, name), WON, { name })];
  const { work } = p.pages;
  if (areaOrder(page(p, work)).some((a) => a.area === name)) return made;
  await changePage(at(p, work), TEXT, (text) => withArea(text, name, sentence));
  return [...made, work];
}

export async function piece(p: Production, name: string, sentence: string): Promise<string[]> {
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

export function department(p: Production, name: string, question: string): string[] {
  if (departmentNames(p).includes(name)) throw new Refused(`There is a department ${name} already.`);
  return [lay(p, `${p.paths.departments}/${name}/department.md`, DEPARTMENT, { name, title: titleOf(name), question })];
}
export function stock(p: Production, name: string, what: string): string[] {
  return [lay(p, `${p.paths.stock}/${name}/card.md`, STOCK, { what, title: titleOf(name.split('/')[1]) })];
}
export function master(p: Production, name: string, what: string): string[] {
  return [lay(p, `${p.paths.masters}/${name}.md`, MASTER, { what, title: titleOf(name) })];
}
