/** The fields: each with its name, and what the best of its finds are. */
import type { Fields } from '../../../server/departments/shapes.ts';
import { fieldAt, THESIS, type Whose } from '../address.ts';
import { door, useDoor } from '../data.ts';
import { Go } from '../Go.tsx';
import { partRow } from '../names.ts';
import { Waits } from '../Waits.tsx';
import { countOf } from '../../ui/format.ts';
import { Finds } from './Finds.tsx';

export function ResearchPart({ whose }: { whose?: Whose }) {
  const asked = useDoor<Fields>(whose ? door.part(whose.id, 'research') : door.research);
  if (!asked.got) return <Waits asked={asked} />;
  if (!asked.got.fields.length) return <p className="nothing-yet">{partRow('research').empty}</p>;
  return (
    <>
      {asked.got.across && <p className="dp-lead"><Go to={THESIS}>The fields side by side: what each claims</Go></p>}
      {asked.got.fields.map((f) => (
        <section key={f.id} className="dp-field">
          <h2><Go to={fieldAt(f.id, whose?.id)}>{f.name}</Go><small>{countOf(f.pages, 'page')}</small></h2>
          <Finds finds={f.finds} whose={whose} />
        </section>
      ))}
    </>
  );
}
