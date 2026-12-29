/** What they made for the film: each work with its pictures and its pages. */
import type { Work, Works } from '../../../server/departments/shapes.ts';
import { useRow } from '../../things/along.ts';
import { FileCard } from '../../things/FileCard.tsx';
import { when } from '../../ui/format.ts';
import { Link } from '../../ui/Link.tsx';
import type { Whose } from '../address.ts';
import { door, useDoor } from '../data.ts';
import { partRow } from '../names.ts';
import { Waits } from '../Waits.tsx';
import { Lines } from './Shelves.tsx';

const One = ({ w, whose }: { w: Work; whose: Whose }) => (
  <section className="part-group">
    <h2>{w.name} {w.shot && <small>for the shot <Link to={`/shot/${encodeURIComponent(w.shot.id)}`}>{w.shot.name}</Link></small>}</h2>
    {w.pictures.length > 0 && <ul className="ed-set">{w.pictures.map((p) => <li key={p.path}><FileCard file={p.path} mtime={p.mtime} name={when(p.mtime)} /></li>)}</ul>}
    {w.pages.length > 0 && <Lines pages={w.pages} whose={whose} />}
  </section>
);

export function WorkPart({ whose }: { whose: Whose }) {
  const asked = useDoor<Works>(door.part(whose.id, 'work'));
  useRow((asked.got?.works ?? []).flatMap((w) => w.pictures.map((p) => p.path)));
  if (!asked.got) return <Waits asked={asked} />;
  return asked.got.works.length ? asked.got.works.map((w) => <One key={w.path} w={w} whose={whose} />) : <p className="part-none">{partRow('work').empty}</p>;
}
