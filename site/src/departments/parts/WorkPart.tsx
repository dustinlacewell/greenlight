/** What they made for the film: each work with its pictures and its pages. */
import type { Work, Works } from '../../../server/departments/shapes.ts';
import { thumbUrl } from '../../api.ts';
import { open } from '../../things/open.ts';
import { fileThing } from '../../things/thing.ts';
import { Link } from '../../ui/Link.tsx';
import type { Whose } from '../address.ts';
import { door, useDoor } from '../data.ts';
import { partRow } from '../names.ts';
import { Waits } from '../Waits.tsx';
import { Lines } from './Shelves.tsx';

const One = ({ w, whose }: { w: Work; whose: Whose }) => (
  <section className="dp-shelf">
    <h2>{w.name} {w.shot && <small>for the shot <Link to={`/shot/${encodeURIComponent(w.shot.id)}`}>{w.shot.name}</Link></small>}</h2>
    {w.pictures.length > 0 && (
      <ul className="dp-pics">
        {w.pictures.map((p) => <li key={p.path}><button type="button" aria-label={`A picture of ${w.name}`} onClick={() => open(fileThing(p.path))}><img src={thumbUrl(p.path, p.mtime, 360)} alt="" loading="lazy" /></button></li>)}
      </ul>
    )}
    {w.pages.length > 0 && <Lines pages={w.pages} whose={whose} />}
  </section>
);

export function WorkPart({ whose }: { whose: Whose }) {
  const asked = useDoor<Works>(door.part(whose.id, 'work'));
  if (!asked.got) return <Waits asked={asked} />;
  return asked.got.works.length ? asked.got.works.map((w) => <One key={w.path} w={w} whose={whose} />) : <p className="nothing-yet">{partRow('work').empty}</p>;
}
