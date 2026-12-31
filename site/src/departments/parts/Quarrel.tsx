/** What they disagree about among themselves: the two sides facing each other, and what has happened since. */
import type { Quarrel as Of } from '../../../server/departments/shapes.ts';
import { Plate } from '../../lines/Plate.tsx';
import { hours } from '../../ui/format.ts';
import { addressOf, type Whose } from '../address.ts';
import { Go } from '../Go.tsx';
import { shotOf } from '../shot-of.ts';

export function Quarrel({ of, whose }: { of: Of; whose: Whose }) {
  const page = of.page && addressOf(of.page, whose);
  return (
    <section className="mind-quarrel">
      <h2>What they argue about</h2>
      {of.question && <p className="mind-asks">{of.question}</p>}
      <div className="mind-sides">
        {of.sides.map((s, i) => (
          <div key={s.name}>
            {of.pictures?.[i] && <Plate shot={shotOf(of.pictures[i])} name={s.name} width={900} />}
            <h3>{s.name}</h3>
            <p>{hours(s.says)}</p>
          </div>
        ))}
      </div>
      {of.since.length > 0 && <ul className="mind-since">{of.since.map((s) => <li key={s.name}><b>{s.name}</b><span>{hours(s.says)}</span></li>)}</ul>}
      {page && <Go to={page} className="mind-more">Read the whole argument</Go>}
    </section>
  );
}
