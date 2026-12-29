/** The last pictures a department brought to the others, with its own words. A press opens the picture with the talk beside it. */
import type { Bench as One } from '../../../server/departments/shapes.ts';
import { FileCard } from '../../things/FileCard.tsx';
import { hours, when } from '../../ui/format.ts';

export function Bench({ of }: { of: One[] }) {
  if (!of.length) return null;
  return (
    <section>
      <h2>On their bench</h2>
      <ul className="ed-set">
        {of.map((b) => <li key={b.picture.path}><FileCard file={b.picture.path} mtime={b.picture.mtime} name={b.room} of={when(b.ts)}>{b.says && <p className="card-says">{hours(b.says)}</p>}</FileCard></li>)}
      </ul>
    </section>
  );
}
