/** An opened part of the film: what it holds at the left; at the right what it is and what they said of it; at the foot a note. */
import type { ReactNode } from 'react';
import { saidSomething } from '../../shared/marked.ts';
import { PlaceTalk } from '../history/around/PlaceTalk.tsx';
import { Link } from '../ui/Link.tsx';
import { Frame } from './Frame.tsx';
import { useHere } from './here.tsx';
import { NoteField } from './NoteField.tsx';
import { SaidOf } from './SaidOf.tsx';

/** The rest stands on its page. */
const MOST = 12;

export function OpenedPlace({ id, lead, children }: { id: string; lead: ReactNode; children: ReactNode }) {
  const { index } = useHere();
  const said = index.talk(id).filter((e) => e.kind === 'patron' && saidSomething(e)).slice(0, MOST);
  return (
    <Frame name={index.nameOf(id)} acts={<Link className="button" to={index.href(id)}>Open its page</Link>}>
      <div className="opened-main">{children}</div>
      <div className="opened-side">
        <div className="opened-talk">
          {lead}
          {said.length > 0 && <section><h3>You said</h3>{said.map((e) => <SaidOf key={e.id} e={e} />)}</section>}
          <section><h3>The talk</h3><PlaceTalk id={id} /></section>
        </div>
        <NoteField thing={id} />
      </div>
    </Frame>
  );
}
