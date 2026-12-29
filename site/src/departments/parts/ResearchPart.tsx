/** The fields as cards: the name, how much there is, and what was found first. */
import type { FieldCard, Fields } from '../../../server/departments/shapes.ts';
import { fieldAt, THESIS, type Whose } from '../address.ts';
import { door, useDoor } from '../data.ts';
import { Go } from '../Go.tsx';
import { partRow } from '../names.ts';
import { Waits } from '../Waits.tsx';

const FEW = 3;

const One = ({ f, whose }: { f: FieldCard; whose?: Whose }) => (
  <li>
    <Go to={fieldAt(f.id, whose?.id)} className="dp-field">
      <b>{f.name}</b><small>{f.pages}</small>
      {f.finds.length > 0 && <span>{f.finds.slice(0, FEW).map((x) => <em key={x.name}>{x.name}</em>)}</span>}
    </Go>
  </li>
);

/** `whose`: only the fields that department digs in, under a head of its own. */
export function ResearchPart({ whose }: { whose?: Whose }) {
  const asked = useDoor<Fields>(whose ? door.part(whose.id, 'research') : door.research);
  const got = asked.got;
  return (
    <>
      {!got ? <Waits asked={asked} /> : !got.fields.length ? <p className="part-none">{whose ? partRow('research').empty : 'Nothing has been dug up yet.'}</p> : (
        <>
          {got.across && <Go to={THESIS} className="part-row"><b>The fields side by side</b></Go>}
          <ul className="dp-fields">{got.fields.map((f) => <One key={f.id} f={f} whose={whose} />)}</ul>
        </>
      )}
    </>
  );
}
