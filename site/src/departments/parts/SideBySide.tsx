/** The fields side by side: one row each, the columns as the page names them. A press opens the field. */
import type { Theses } from '../../../server/read/studio-shapes.ts';
import { fieldAt } from '../address.ts';
import { useDoor } from '../data.ts';
import { Go } from '../Go.tsx';
import { PartHead } from '../../ui/PartHead.tsx';
import { Waits } from '../Waits.tsx';

export function SideBySide() {
  const asked = useDoor<Theses>('/api/departments/side-by-side');
  if (!asked.got) return <Waits asked={asked} />;
  const { whole } = asked.got;
  if (!whole) return <p className="part-none">No page across the fields is written yet.</p>;
  return (
    <>
      <PartHead name={whole.title} />
      <div className="dp-table wide">
        <table>
          <thead><tr><th scope="col">Field</th>{whole.columns.map((c) => <th scope="col" key={c}>{c}</th>)}</tr></thead>
          <tbody>
            {whole.halls.map((h) => (
              <tr key={h.name}>
                <th scope="row">{h.field ? <Go to={fieldAt(h.field)}>{h.name}</Go> : h.name}</th>
                {h.cells.map((cell, i) => <td key={whole.columns[i]} data-name={whole.columns[i]}>{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="dp-under">{whole.claim}</p>
    </>
  );
}
