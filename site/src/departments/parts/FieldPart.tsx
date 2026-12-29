/** One field like the opening of a book: what it claims, its best finds, then its contents. */
import type { Field } from '../../../server/departments/shapes.ts';
import { addressOf, type Whose } from '../address.ts';
import { door, useDoor } from '../data.ts';
import { Go } from '../Go.tsx';
import { PartHead } from '../../ui/PartHead.tsx';
import { Waits } from '../Waits.tsx';
import { countOf } from '../../ui/format.ts';
import { Finds } from './Finds.tsx';

export function FieldPart({ field, whose }: { field: string; whose?: Whose }) {
  const asked = useDoor<Field>(door.field(field));
  const f = asked.got;
  if (!f) return <Waits asked={asked} none="There is no such field." />;
  return (
    <>
      <PartHead name={f.name} count={countOf(f.pages, 'page')} />
      {f.claim && <p className="dp-asks">{f.claim.says} <Go to={addressOf(f.claim.path, whose)!}>Why they say so</Go></p>}
      {f.finds.length > 0 && <section className="part-group"><h2>Best finds</h2><Finds finds={f.finds} whose={whose} /></section>}
      <section className="part-group">
        <h2>All pages</h2>
        <div className="dp-contents">
          {[...f.chapters, ...(f.about.length ? [{ name: 'About the research', pages: f.about }] : [])].map((c) => (
            <section key={c.name}>
              <h3>{c.name}</h3>
              <ul>{c.pages.map((p) => <li key={p.path}><Go to={addressOf(p.path, whose)!}>{p.title}</Go></li>)}</ul>
            </section>
          ))}
        </div>
      </section>
    </>
  );
}
