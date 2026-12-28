/** What they can do, each by its best piece. A press opens the page that tells how, or where there is none the picture itself. */
import { useState } from 'react';
import type { Skill } from '../../../server/departments/shapes.ts';
import { OpenLink } from '../../things/OpenLink.tsx';
import { fileThing } from '../../things/thing.ts';
import { Mark } from '../../ui/Mark.tsx';
import { Thumb } from '../../ui/Thumb.tsx';
import { addressOf, type Whose } from '../address.ts';
import { Go } from '../Go.tsx';
import { byWorth } from './worth.ts';

const FEW = 6;

function One({ s, whose }: { s: Skill; whose: Whose }) {
  const to = s.at && addressOf(s.at, whose);
  const inside = (
    <>
      {s.picture && <Thumb path={s.picture.path} v={s.picture.mtime} width={640} />}
      <b>{s.name}</b>
      {(s.grade || s.words) && <em>{s.grade && <Mark grade={s.grade} said />}{s.words && <q>{s.words}</q>}</em>}
      {s.more && <span>{s.more}</span>}
    </>
  );
  const look = `fr-card${s.picture ? '' : ' bare'}`;
  if (to) return <Go to={to} className={look}>{inside}</Go>;
  return s.picture ? <OpenLink thing={fileThing(s.picture.path, { name: s.name })} className={look}>{inside}</OpenLink> : <div className={look}>{inside}</div>;
}

export function Skills({ of, whose }: { of: Skill[]; whose: Whose }) {
  const [all, setAll] = useState(false);
  if (!of.length) return null;
  const some = byWorth(of);
  return (
    <section>
      <h2>What they can do</h2>
      <ul className="fr-cards is-skills">{(all ? some : some.slice(0, FEW)).map((s) => <li key={s.name}><One s={s} whose={whose} /></li>)}</ul>
      {!all && some.length > FEW && <button type="button" className="fr-all" onClick={() => setAll(true)}>Show all {some.length}</button>}
    </section>
  );
}
