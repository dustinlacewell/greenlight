/** The last pictures a department brought to the others, with its own words. A press opens the picture with the talk beside it. */
import type { Bench as One } from '../../../server/departments/shapes.ts';
import { OpenLink } from '../../things/OpenLink.tsx';
import { fileThing } from '../../things/thing.ts';
import { hours, when } from '../../ui/format.ts';
import { Thumb } from '../../ui/Thumb.tsx';

export function Bench({ of }: { of: One[] }) {
  if (!of.length) return null;
  return (
    <section>
      <h2>On their bench</h2>
      <ul className="fr-cards">
        {of.map((b) => (
          <li key={b.picture.path}>
            <OpenLink thing={fileThing(b.picture.path)} className="fr-card">
              <Thumb path={b.picture.path} v={b.picture.mtime} width={640} />
              <small>{when(b.ts)}, for {b.room}</small>
              {b.says && <span>{hours(b.says)}</span>}
            </OpenLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
