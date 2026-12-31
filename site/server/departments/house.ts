/** The departments as they stand on the disk: who there is, what each says of itself, what is theirs. */
import { DIR, long, workName } from '../../shared/folders.ts';
import { files, list, read } from '../read/studio-disk.ts';
import { charter, front, workRows } from '../read/studio-parse.ts';
import { departmentIds } from '../read/studio-facts.ts';
import { frontMatter } from '../../../core/formats/pages.ts';
import { wasIn } from '../../../core/rules/whose.ts';
import { nameOf } from './words.ts';

export interface Dept { id: string; name: string; question: string; owns: string; hands: string; digs: string[]; /** what it was called before */ was: string[]; more: string; works: { path: string; name: string }[] }

export function deptOf(root: string, id: string): Dept | undefined {
  if (!list(root, DIR.departments).folders.includes(id)) return;
  const text = read(root, `${DIR.departments}/${id}/department.md`);
  if (text === undefined) return;
  const c = charter(text);
  const fields = list(root, DIR.knowledge).folders;
  return {
    id, name: nameOf(id), question: c.question, owns: c.owns, hands: c.hands, digs: c.digs.filter((d) => fields.includes(d)),
    was: wasIn(frontMatter(text).head), more: beyond(front(text).body), works: workRows(read(root, `${DIR.departments}/${id}/work.md`) ?? '').map((r) => ({ path: workName(r.path, list(root, DIR.departments).folders), name: r.words.replace(/[`*]/g, '') })),
  };
}
export const depts = (root: string): Dept[] => departmentIds(root).flatMap((id) => deptOf(root, id) ?? []);

/** What a first page says beyond its question, its fields and its title. Pure. */
export const beyond = (body: string): string => body.replace(/^# .*$/m, '').replace(/^\*\*(Its question|Owns|Hands over):\*\*.*$/gm, '')
  .replace(/^\*\*Digs in:\*\*[^\n]*\n(?:[ \t]*-.*(?:\n|$))+/m, '').replace(/\n{3,}/g, '\n\n').trim();

export const fieldsOf = (root: string): string[] => list(root, DIR.knowledge).folders.filter((f) => files(root, `${DIR.knowledge}/${f}`, 1).some((p) => p.endsWith('.md')) || list(root, `${DIR.knowledge}/${f}`).folders.length);
/** The folders in which a department's own words stand, and those of its research. */
export const ownFolders = (d: Dept): string[] => [`${DIR.departments}/${d.id}`, ...d.works.filter((w) => /^stock\//.test(w.path)).map((w) => long(w.path))];
export const researchFolders = (d: Dept): string[] => d.digs.map((f) => `${DIR.knowledge}/${f}`);
