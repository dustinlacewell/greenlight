/** What a department is on: a maker of its at work now, else the next rung its journal names, else its last talk. */
import { DIR, long } from '../../shared/folders.ts';
import type { TalkRow } from '../model/studio-talks.ts';
import { mtime, read } from '../read/studio-disk.ts';
import { journalOf } from './journal.ts';
import type { Dept } from './house.ts';
import type { Doing } from './shapes.ts';
import { headOf, nameOf, upper } from './words.ts';

/** A talk is a department's when its title names it: "Harbour room: Sound", "Sound for the storm", "Handbooks: finish and camera". Pure. */
export const isOf = (title: string, d: Pick<Dept, 'id' | 'was'>): boolean => [d.id, ...d.was].some((id) => names(title, id));
function names(title: string, id: string): boolean {
  const name = nameOf(id).toLowerCase();
  const short = id.split('-')[0];
  const [before, after] = title.toLowerCase().split(/:\s*/, 2);
  if (before === name || before === short || new RegExp(`^${name}\\b(?!:)`).test(title.toLowerCase())) return true;
  if (after === undefined) return false;
  return after.replaceAll(name, id).split(/,\s*|\s+and\s+/).some((w) => w.replace(/['’]s\b.*$/, '') === id);
}

const SAYS_NOTHING = /^the (need|idea|brief)$/i;
const DATE = (s: string) => Date.parse(s.replace(' ', 'T'));
/** The thing it was about, by the title of the page it was sent to read, else the talk's own name without the department's. */
function about(root: string, row: TalkRow, d: Dept): string {
  const page = row.works.find((w) => /^areas\/.*\/(the-need|idea|brief)$/.test(w.replace(/\.md$/, '')));
  const path = page && `${long(page.replace(/\.md$/, ''))}.md`;
  const title = path && mtime(root, path) ? headOf(read(root, path) ?? '', path).title : '';
  if (title && !SAYS_NOTHING.test(title)) return title;
  const name = new RegExp(`^${d.name}: |: (${d.name}|${d.id})$`, 'i');
  return upper(row.title.replace(name, '').trim());
}

export interface Live { dept?: string; what: string; back?: number }
export function doingOf(root: string, d: Dept, live: Live[], talks: TalkRow[]): Doing | undefined {
  const now = live.find((m) => m.dept === d.name && !m.back);
  if (now) return { kind: 'live', says: now.what };
  const next = journalOf(read(root, `${DIR.departments}/${d.id}/journal.md`) ?? '').next;
  if (next) return { kind: 'next', says: next };
  const last = talks.filter((t) => isOf(t.title, d)).sort((a, b) => b.last.localeCompare(a.last))[0];
  return last && { kind: 'last', says: about(root, last, d), at: DATE(last.last) };
}
