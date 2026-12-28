/** Pages on shelves: each by its title and the line that says what stands on it. */
import type { PageLine, Shelf } from '../../../server/departments/shapes.ts';
import { addressOf, type Whose } from '../address.ts';
import { Go } from '../Go.tsx';

export const Lines = ({ pages, whose }: { pages: PageLine[]; whose?: Whose }) => (
  <ul className="dp-lines">
    {pages.map((p) => <li key={p.path}><Go to={addressOf(p.path, whose) ?? '#'}><b>{p.title}</b>{p.what && <span>{p.what}</span>}</Go></li>)}
  </ul>
);
export const Shelves = ({ shelves, whose }: { shelves: Shelf[]; whose?: Whose }) =>
  shelves.map((s) => <section key={s.name} className="dp-shelf">{s.name && <h2>{s.name} <small>{s.pages.length}</small></h2>}<Lines pages={s.pages} whose={whose} /></section>);
