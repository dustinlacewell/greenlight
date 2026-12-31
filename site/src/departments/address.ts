/**
 * The addresses of the departments. Every page has its own, so that Back works and a link can be sent. Pure.
 *   /departments                                     all of them
 *   /departments/<id>[/<part>[/<what is open>]]      one of them; without a part its feed, ?day=2026-12-27 from a day on
 *   /departments/<id>/keeps                          its parts, on a phone
 *   /departments/<id>/talks/orders                   what the director gave it to do
 *   /departments/research[/<field>[/<page>]]         all that was found out, whoever dug it
 */
import { DIR, isIn, long, short } from '../../shared/folders.ts';
import type { PartId } from '../../server/departments/shapes.ts';

export const DEPARTMENTS = '/departments';
export const RESEARCH = `${DEPARTMENTS}/research`;
/** The fields laid side by side. */
export const THESIS = `${RESEARCH}/thesis`;

export type Part = PartId;
export interface At { dept?: string; part: Part | 'list'; rest: string }
export interface Whose { id: string; digs: string[] }

const PARTS: Part[] = ['research', 'handbook', 'techniques', 'masters', 'thinking', 'tools', 'work', 'talks'];
const on = (...parts: string[]) => [DEPARTMENTS, ...parts.filter(Boolean).map((p) => p.split('/').map(encodeURIComponent).join('/'))].join('/');
const bare = (path: string) => path.replace(/\.md$/, '');

export const roomAt = (id: string, part: At['part'] = 'who', rest = '') => (part === 'who' || part === 'list' ? on(id) : on(id, part, rest));
export const feedFrom = (id: string) => (day?: string): string => (day ? `${on(id)}?day=${day}` : on(id));
/** The list of its parts, which has a page of its own only on a phone. */
export const keepsAt = (id: string) => on(id, 'keeps');
export const isKeeps = (pathname: string) => /^\/departments\/[^/]+\/keeps\/?$/.test(pathname);
export const fieldAt = (field: string, dept?: string, page = '') => (dept ? on(dept, 'research', field, page) : on('research', field, page));
/** `dept`: one of them; `research` is all of them. */
export const searchAt = (words: string, dept?: string) => `${dept ? on(dept) : DEPARTMENTS}${words ? `?q=${encodeURIComponent(words)}` : ''}`;

const read = (part: string) => { try { return decodeURIComponent(part); } catch { return part; } };
export function parseAt(pathname: string): At {
  const [, first, second, ...rest] = pathname.split('/').filter(Boolean).map(read);
  if (!first) return { part: 'list', rest: '' };
  if (first === 'research') return { part: 'research', rest: [second, ...rest].filter(Boolean).join('/') };
  const part = PARTS.find((p) => p === second);
  return { dept: first, part: part ?? 'who', rest: part ? rest.join('/') : '' };
}

/** The file an address opens; nothing where it names a shelf. */
export function pathOf({ dept, part, rest }: At): string | undefined {
  if (!rest || part === 'talks') return;
  if (part === 'research') return rest === 'thesis' ? `${DIR.knowledge}/thesis.md` : rest.includes('/') ? `${DIR.knowledge}/${rest}.md` : undefined;
  if (part === 'tools') return rest.startsWith('checks/') ? `${DIR.departments}/${dept}/${rest}.md` : `${DIR.stock}/${rest}${rest.split('/').length > 2 ? '' : '/card'}.md`;
  if (part === 'work') return `${long(rest)}.md`;
  return `${DIR.departments}/${dept}/${part === 'thinking' ? '' : `${part}/`}${rest}.md`;
}

/** Where a page is read. Research stays with the department one is in, as far as it digs there. */
export function addressOf(path: string, whose?: Whose): string | undefined {
  const [place, ...page] = short(bare(path)).split('/');
  if (place === 'knowledge') {
    const [field, ...of] = page;
    if (!of.length) return field === 'thesis' ? THESIS : undefined;
    return fieldAt(field, whose?.digs.includes(field) ? whose.id : undefined, of.join('/'));
  }
  if (place === 'departments' && page[1]) {
    const [id, ...own] = page;
    if (own.length === 1 && own[0] === 'department') return roomAt(id);
    if (own.length === 1 && own[0] === 'work') return roomAt(id, 'work');
    if (own[0] === 'checks') return roomAt(id, 'tools', own.join('/'));
    if (['handbook', 'techniques', 'masters'].includes(own[0]) && own.length > 1) return roomAt(id, own[0] as Part, own.slice(1).join('/'));
    return roomAt(id, 'thinking', own.join('/'));
  }
  if (place === 'stock' && page[1]) {
    const tool = page.slice(0, page[2] === 'card' ? 2 : undefined).join('/');
    return whose ? roomAt(whose.id, 'tools', tool) : `/studio/owned?part=${encodeURIComponent(page.slice(0, 2).join('/'))}`;
  }
  if (place === 'areas' && whose) return roomAt(whose.id, 'work', ['areas', ...page].join('/'));
}

/** A page of a talk is no page to be read here: it opens as the talk. */
export const isTalk = (path: string) => isIn(path, DIR.record);

/** The page one step above. */
export function above({ dept, part, rest }: At): string | undefined {
  if (part === 'list') return;
  if (part === 'who') return DEPARTMENTS;
  if (part === 'research' && rest) return rest.includes('/') ? fieldAt(rest.split('/')[0], dept) : dept ? roomAt(dept, 'research') : RESEARCH;
  if (!dept) return DEPARTMENTS;
  return rest ? roomAt(dept, part) : roomAt(dept);
}
