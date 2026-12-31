/** The readings of the studio, asked when the page asks and held a few seconds. None of it is in /api/state. */
import { DIR } from '../../shared/folders.ts';
import { plainName } from '../model/studio-words.ts';
import { theses } from './studio-know.ts';
import { shelf } from './studio-shelf.ts';
import { warm } from './studio-warm.ts';
import { mtime, read, servable } from './studio-disk.ts';
import { front, heading } from './studio-parse.ts';
import { pageTurns } from '../../../core/formats/record.ts';
import { search, talksOf, withCame } from './studio-record.ts';
import { owned, part } from './studio-stock.ts';
import { recordOf } from '../../../core/production.ts';

export interface StudioAnswer { status: number; body: unknown }

const KEPT_MS = 5000;
const held = new Map<string, { at: number; value: unknown }>();
function kept<T>(key: string, make: () => T): T {
  const have = held.get(key);
  if (have && Date.now() - have.at < KEPT_MS) return have.value as T;
  const value = make();
  if (held.size > 200) held.clear();
  held.set(key, { at: Date.now(), value });
  return value;
}

/** One page's words. A talk comes cut into its turns, under the title the record gives it. */
export function page(root: string, rel: string) {
  if (!servable(root, rel)) return;
  const raw = read(root, rel);
  if (raw === undefined) return;
  const { what, body } = front(raw);
  const [talk] = rel.startsWith(`${DIR.record}/`) ? withCame(root, talksOf(root, (r) => recordOf({ paths: DIR }, r.page) === rel)) : [];
  return {
    path: rel, what, mtime: mtime(root, rel),
    // The title stands at the head already: its own line is not said twice.
    text: body.replace(/^\s*# .*(\n|$)/, ''),
    title: talk?.title ?? heading(body) ?? plainName(rel.slice(rel.lastIndexOf('/') + 1)),
    ...(talk ? { turns: pageTurns(body), talk } : {}),
  };
}

const none = (what: string): StudioAnswer => ({ status: 404, body: { error: `no such ${what}` } });
const some = (value: unknown, what: string): StudioAnswer => (value === undefined ? none(what) : { status: 200, body: value });

export function studioAnswer(root: string, url: URL): StudioAnswer {
  const [, , first, second, ...more] = url.pathname.split('/');
  if (first !== 'studio' || more.length) return none('door');
  const q = url.searchParams;
  const key = `${root}|${url.pathname}${url.search}`;
  if (second === 'owned') {
    const id = q.get('part');
    return id ? some(kept(key, () => part(root, id)), 'part') : some(kept(key, () => owned(root)), 'stock');
  }
  if (second === 'shelf') return some(warm(key, () => shelf(root)), 'shelf');
  if (second === 'know') return some(warm(key, () => theses(root)), 'library');
  if (second === 'talks') return some(kept(key, () => search(root, q.get('q') ?? '')), 'talks');
  if (second === 'page') return some(page(root, q.get('path') ?? ''), 'page');
  return none('door');
}
