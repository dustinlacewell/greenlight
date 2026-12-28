/** The front of a department: known by its work first. Its best piece, what it brought last, what it can and can't do, what it quarrels about, what it dug up. */
import type { ReactNode } from 'react';
import type { Room } from '../../../server/departments/shapes.ts';
import { Mark } from '../../ui/Mark.tsx';
import { Plate } from '../../lines/Plate.tsx';
import { useRow } from '../../things/along.ts';
import { roomAt, type Whose } from '../address.ts';
import { Go } from '../Go.tsx';
import { Prose } from '../reading/Prose.tsx';
import { Doing } from '../AllRooms.tsx';
import { shotOf } from '../shot-of.ts';
import { Digs } from './Digs.tsx';
import { Bench } from './Bench.tsx';
import { Quarrel } from './Quarrel.tsx';
import { Skills } from './Skills.tsx';
import './front.css';

function Top({ room, whose }: { room: Room; whose: Whose }) {
  const { best } = room;
  return (
    <header className={`fr-top${best ? '' : ' bare'}`} data-title={room.name}>
      {best && <div className="fr-best"><Plate shot={shotOf(best)} name={best.name} width={1600} /></div>}
      <div className="fr-name">
        <h1>{room.name}</h1>
        <p>{room.question}</p>
      </div>
      <div className="fr-now">
        {best?.name && <p className="fr-of"><span>In the picture: {best.name}</span>{best.grade ? <Mark grade={best.grade} said /> : best.words && <q>{best.words}</q>}</p>}
        <Doing of={room.doing} />
      </div>
      {room.after && <div className="fr-after"><Prose text={room.after.text} links={room.after.links} whose={whose} ours /></div>}
    </header>
  );
}

function Lacks({ room }: { room: Room }) {
  if (!room.lacks.length && !room.rung) return null;
  return (
    <section className="fr-lacks">
      {room.lacks.length > 0 && <div><h2>What they can’t do yet</h2><ol>{room.lacks.map((l) => <li key={l.name}><b>{l.name}</b><span>{l.says}</span></li>)}</ol></div>}
      {room.rung && <div className="fr-rung"><h2>What they try next</h2><p>{room.rung}</p>{room.journal && <Go to={roomAt(room.id, 'thinking', 'journal')}>Read their journal</Go>}</div>}
    </section>
  );
}

/** `shelves`: on a phone they stand among the parts of the front. */
export function Front({ room, whose, shelves }: { room: Room; whose: Whose; shelves?: ReactNode }) {
  useRow([room.best, ...room.skills.map((s) => s.picture)].flatMap((p) => (p ? [p.path] : [])));
  return (
    <div className="fr">
      <Top room={room} whose={whose} />
      <Bench of={room.bench} />
      <Skills of={room.skills} whose={whose} />
      {shelves}
      <Lacks room={room} />
      {room.quarrel && <Quarrel of={room.quarrel} whose={whose} />}
      <Digs of={room.finds} whose={whose} />
    </div>
  );
}
