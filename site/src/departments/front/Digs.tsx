/** What was dug up: one find of each field, under the name of the field. */
import type { Find } from '../../../server/departments/shapes.ts';
import { addressOf, type Whose } from '../address.ts';
import { Go } from '../Go.tsx';

export function Digs({ of, whose }: { of: Find[]; whose: Whose }) {
  if (!of.length) return null;
  return (
    <section>
      <h2>Found while digging</h2>
      <ul className="fr-cards">
        {of.map((f) => {
          const to = f.path && addressOf(f.path, whose);
          const says = <>{f.field && <small>{f.field}</small>}<b>{f.name}</b>{f.says && <span>{f.says}</span>}</>;
          return <li key={f.name}>{to ? <Go to={to} className="fr-card bare">{says}</Go> : <div className="fr-card bare">{says}</div>}</li>;
        })}
      </ul>
    </section>
  );
}
