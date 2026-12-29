/** The front of a department: known by its work first. Its best piece, what it brought last, what it can and can't do, what it quarrels about, what it dug up. */
import type { CSSProperties } from 'react';
import type { Room } from '../../../server/departments/shapes.ts';
import { Mark } from '../../ui/Mark.tsx';
import { Plate } from '../../lines/Plate.tsx';
import { useRow } from '../../things/along.ts';
import { roomAt, type Whose } from '../address.ts';
import { Go } from '../Go.tsx';
import { Prose } from '../reading/Prose.tsx';
import { faceUrl } from '../../screen/sheets.ts';
import { mediaOfPic, shotOf } from '../shot-of.ts';
import { Digs } from './Digs.tsx';
import { Bench } from './Bench.tsx';
import { Doing } from './Doing.tsx';
import { Quarrel } from './Quarrel.tsx';
import { Skills } from './Skills.tsx';
import './front.css';

function Top({ room, whose }: { room: Room; whose: Whose }) {
  const { best } = room;
  return (
    <header className={`fr-top${best ? '' : ' bare'}`} data-title={room.name}>
      {/* The large picture takes a moment to be made: until it is there the small one stands under it. */}
      {best && <div className="fr-best" style={{ '--face': `url("${faceUrl(mediaOfPic(best))}")` } as CSSProperties}><Plate shot={shotOf(best)} name={best.name} width={1600} /></div>}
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

export function Front({ room, whose }: { room: Room; whose: Whose }) {
  useRow([room.best, ...room.bench.map((b) => b.picture), ...room.skills.map((s) => s.picture)].flatMap((p) => (p ? [p.path] : [])));
  const bare = !room.best && !room.question && !room.doing && !room.after && !room.bench.length && !room.skills.length && !room.lacks.length && !room.rung && !room.quarrel && !room.finds.length;
  return (
    <div className="fr">
      <Top room={room} whose={whose} />
      <Bench of={room.bench} />
      <Skills of={room.skills} whose={whose} />
      <Lacks room={room} />
      {room.quarrel && <Quarrel of={room.quarrel} whose={whose} />}
      <Digs of={room.finds} whose={whose} />
      {bare && <p className="part-none">This department has made nothing yet.</p>}
    </div>
  );
}
