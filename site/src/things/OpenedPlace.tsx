/** An opened part of the film: what it holds at the left; at the right what it is and what they said of it; at the foot a note. */
import { useMemo, type ReactNode } from 'react';
import { saidSomething } from '../../shared/marked.ts';
import { PlaceTalk } from '../history/around/PlaceTalk.tsx';
import { holding, postsOf } from '../room/spoken.ts';
import { threadsIn } from '../threads/useThreads.ts';
import { Link } from '../ui/Link.tsx';
import { Frame } from './Frame.tsx';
import { useHere } from './here.tsx';
import { NoteField } from './NoteField.tsx';
import { Remarks } from './Remarks.tsx';

/** The rest stands on its page. */
const MOST = 12;

export function OpenedPlace({ id, lead, children }: { id: string; lead: ReactNode; children: ReactNode }) {
  const { film, index } = useHere();
  const posts = useMemo(() => holding(postsOf(threadsIn(film)), new Set(index.talk(id).filter((e) => e.kind === 'patron' && saidSomething(e)).slice(0, MOST))), [film, index, id]);
  return (
    <Frame name={index.nameOf(id)} acts={<Link className="button" to={index.href(id)}>Open its page</Link>}>
      <div className="opened-main">{children}</div>
      <div className="opened-side">
        <div className="opened-talk">
          {lead}
          {posts.length > 0 && <section><h3>You said</h3><Remarks threads={posts} empty="" /></section>}
          <section><h3>The talk</h3><PlaceTalk id={id} /></section>
        </div>
        <NoteField thing={id} />
      </div>
    </Frame>
  );
}
