/** Where a production keeps what it knows, and which kind of page lies where. */
import { readdirSync, realpathSync } from 'node:fs';
import { join, sep } from 'node:path';
import { byName } from '../core/formats/text.ts';
import { at, shown, type Production } from '../core/production.ts';
import type { Group } from '../core/rules/finds.ts';
import { isFile, isFolder, matching } from '../core/store/files.ts';

/** who takes an exam must not stumble over its answers */
const NEVER = ['__pycache__', 'node_modules', 'exam-answers.md'];

const real = (path: string): string => { try { return realpathSync.native(path); } catch { return path; } };
/** Two paths of one file have one of these. */
const alike = (path: string): string => (sep === '\\' ? real(path).toLowerCase() : real(path));

/** Every page and program that `find` reads: the whole path by the name it is told by, in the order of names. */
export function knownFiles(p: Production): Map<string, string> {
  const { find, paths: { vision, verdicts, masters, stock, areas, departments, knowledge, words } } = p.settings;
  const leftOut = new Set([...find.not, words].map((name) => alike(at(p, name))));
  const homes = [vision, p.pages.inThisFilm, verdicts, masters, stock, areas, departments, knowledge].map((home) => at(p, home));
  const found = [
    ...[...homes, p.craft].flatMap((home) => walk(real(home), leftOut)),
    ...find.also.flatMap((form) => matching(p.root, form)).map((name) => at(p, name)).filter(isFile),
  ];
  return new Map(found.map((full) => [shown(p, full), full] as const).sort(([a], [b]) => byName(a, b)));
}

function walk(folder: string, leftOut: ReadonlySet<string>): string[] {
  if (!isFolder(folder) || leftOut.has(alike(folder))) return [];
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = join(folder, entry.name);
    if (NEVER.includes(entry.name) || entry.name.startsWith('.')) return [];
    if (entry.isDirectory() || (entry.isSymbolicLink() && isFolder(full))) return walk(full, leftOut);
    return /\.(md|py)$/.test(entry.name) && !leftOut.has(alike(full)) ? [full] : [];
  });
}

/** The group of each page. */
export function groupsOf(p: Production, names: ReadonlyMap<number, string>): Map<number, Group> {
  const { masters, stock, areas, knowledge, departments, verdicts, vision } = p.paths;
  const homes: [home: string, group: (below: string[]) => Group][] = [
    [masters, () => 'stands'], [stock, (below) => (below.at(-1) === 'card.md' ? 'stands' : 'craft')], [areas, () => 'happened'], [knowledge, () => 'facts'],
    [departments, ofADepartment], [shown(p, real(p.craft)), () => 'craft'], [p.pages.inThisFilm, () => 'rules'], [verdicts, () => 'rules'], [vision, () => 'rules'],
  ];
  const lists = [p.pages.wants, p.pages.notes];
  const groupOf = (name: string): Group => {
    if (lists.includes(name)) return 'happened';
    const [home, group] = homes.find(([place]) => name.startsWith(`${place}/`)) ?? [];
    return home === undefined ? 'rules' : group!(name.slice(home.length + 1).split('/')); // else it is named in `find.also`
  };
  return new Map([...names].map(([id, name]) => [id, groupOf(name)]));
}

/** Its card and all that it hands on; not its journal, its exam and its open work. */
function ofADepartment(below: string[]): Group {
  const handedOn = below.length > 1 && !['journal.md', 'exam-results.md'].includes(below.at(-1)!) && !['open', 'exam'].includes(below[1]);
  return handedOn ? 'craft' : 'happened';
}
