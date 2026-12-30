/** The masters of a production, and what a looker saw of them in one piece (docs/formats/masters.md). */
import { basename, extname } from 'node:path';
import { jsonOf, jsonText, isGroup } from '../core/formats/json.ts';
import { masterOf, standsIn, type Checked, type Master } from '../core/formats/masters.ts';
import { at, page, type Production } from '../core/production.ts';
import { Refused } from '../core/refused.ts';
import { leftOut, missing } from '../core/rules/masters.ts';
import { markOf, matching, read } from '../core/store/files.ts';
import { writeWhole } from '../core/store/whole.ts';

export const standing = (p: Production): Master[] =>
  matching(at(p, p.paths.masters), '*.md').flatMap((file) => masterOf(file.slice(0, -3), page(p, `${p.paths.masters}/${file}`)) ?? []);
export const standingIn = (p: Production, where: string): Master[] => standing(p).filter((m) => standsIn(m, where));

/** One page for each file, whatever its name: a changed file is looked at again. */
function recordPage(p: Production, file: string): string {
  const folder = at(p, p.paths.masters, 'checked');
  const mark = markOf(at(p, file));
  const [kept] = matching(folder, `*-${mark}.json`);
  return at(p, p.paths.masters, 'checked', kept ?? `${basename(file, extname(file))}-${mark}.json`);
}

export function record(p: Production, file: string): Checked | undefined {
  const full = recordPage(p, file);
  const text = read(full);
  if (!text) return undefined;
  const kept = jsonOf(text);
  if (!isGroup(kept)) throw new Refused(`${full} is broken: mend it, or delete it and look at the file again.`);
  return kept as unknown as Checked;
}
export const keep = (p: Production, file: string, checked: Checked): void => writeWhole(recordPage(p, file), `${jsonText(checked, { indent: 1 })}\n`);

/** Why this piece may not go to the patron yet, one line for each reason. A production without masters asks nothing. */
export function shut(p: Production, file: string): string[] {
  const there = standing(p).filter((m) => m.must.size);
  if (!there.length) return [];
  const kept = record(p, file);
  return kept ? missing(kept, there) : [`nobody looked whether it kept what was won: greenlight masters shows ${file} THING[,THING]   (or: none "why")`];
}
/** What the patron has to hear with the piece. */
export function sayItToo(p: Production, file: string): string[] {
  const kept = record(p, file);
  return kept ? leftOut(kept, standing(p)) : [];
}
