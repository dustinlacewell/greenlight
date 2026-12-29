/** Pages on shelves: what can be looked at first, then the rest by title and the line that says what stands on it. */
import type { PageLine, Shelf } from '../../../server/departments/shapes.ts';
import { addressOf, type Whose } from '../address.ts';
import { PageCard } from './PageCard.tsx';

export function Lines({ pages, whose }: { pages: PageLine[]; whose?: Whose }) {
  const [shown, told] = [pages.filter((p) => p.picture), pages.filter((p) => !p.picture)];
  const list = (some: PageLine[], look: string) => some.length > 0 && <ul className={look}>{some.map((p) => <li key={p.path}><PageCard to={addressOf(p.path, whose) ?? '#'} name={p.title} what={p.what} picture={p.picture} /></li>)}</ul>;
  return <>{list(shown, 'ed-set')}{list(told, 'dp-lines')}</>;
}
export const Shelves = ({ shelves, whose }: { shelves: Shelf[]; whose?: Whose }) =>
  shelves.map((s) => <section key={s.name} className="part-group">{s.name && <h2>{s.name} <small>{s.pages.length}</small></h2>}<Lines pages={s.pages} whose={whose} /></section>);
