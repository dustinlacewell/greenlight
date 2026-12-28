/** Something they said: a verdict or a note. Opened, it shows the words whole, what they are about, and what came of them. */
import type { Entry } from '../../shared/types.ts';
import { Answered } from '../desk/Answered.tsx';
import { clipAfter } from '../film/came.ts';
import { MarkedFrame } from '../markup/Marked.tsx';
import { SentPictures } from '../pictures/SentPictures.tsx';
import { when } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { Mark } from '../ui/Mark.tsx';
import { Thumb } from '../ui/Thumb.tsx';
import { AnyFile } from './AnyFile.tsx';
import { spokenOf } from './file-facts.ts';
import { Frame } from './Frame.tsx';
import { Gone } from './Gone.tsx';
import { useHere } from './here.tsx';
import type { OpenedProps } from './Opened.tsx';
import { entryWith, saidThing } from './said-facts.ts';
import { Small, type SmallProps } from './Small.tsx';

export function Said({ e, ...rest }: SmallProps & { e: Entry }) {
  const { film, index } = useHere();
  const about = rest.as === 'line' ? undefined : spokenOf(e, index, film.choices)[0];
  return <Small {...rest} loves={about} thing={saidThing(e)} icon="words" name={e.body || e.title || (e.note?.marked && 'Your drawing') || (e.pictures && 'Your picture') || index.nameOf(e.links[0] ?? 'film')}
    more={<><time>{when(e.ts, e.when.length !== 10)}</time>{e.grade && <Mark grade={e.grade} />}</>}
    picture={about && <Thumb path={about} width={rest.as === 'row' ? 240 : 480} />} />;
}

export function OpenedSaid({ of }: OpenedProps) {
  const { film, index } = useHere();
  const e = entryWith(of, index.talk('film')) ?? entryWith(of, film.entries);
  if (!e) return <Gone what="remark" />;
  const about = spokenOf(e, index, film.choices);
  const after = clipAfter(e, index, film.choices, film.waiting)?.file;
  const id = e.links[0] ?? 'film';
  return (
    <Frame name={`You said of ${id === 'film' ? 'the film' : index.nameOf(id)}`} place={when(e.ts, e.when.length !== 10)}
      acts={<Link className="button" to={index.href(id)}>Open its page</Link>}>
      <div className="opened-read">
        <div className="opened-words">
          {e.grade && <Mark grade={e.grade} />}
          <MarkedFrame e={e} />
          <p>{e.body || e.title}</p>
          <SentPictures of={e.pictures} />
        </div>
        {about.length > 0 && (
          <section>
            <h3>About</h3>
            <ul className="thing-tiles">{about.map((f) => <li key={f}><AnyFile file={f} at={e.note?.second} as="tile" /></li>)}</ul>
          </section>
        )}
        <section>
          {after && <h3>Made since</h3>}
          {after && <ul className="thing-tiles"><li><AnyFile file={after} as="tile" /></li></ul>}
          <Answered e={e} film={film} index={index} />
        </section>
      </div>
    </Frame>
  );
}
