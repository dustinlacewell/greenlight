/** The third panel: what they last said about this thing, whole, what came of it, and the older words folded. */
import type { Entry, State } from '../../../shared/types.ts';
import { goOn } from '../../deck/goOn.ts';
import { lastWord, wordMark } from '../../deck/last.ts';
import type { Index } from '../../film-index.ts';
import { MarkedFrame } from '../../markup/Marked.tsx';
import { saidSomething } from '../../../shared/marked.ts';
import { SentPictures } from '../../pictures/SentPictures.tsx';
import { useRoute } from '../../route.ts';
import { when } from '../../ui/format.ts';
import { Mark } from '../../ui/Mark.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { AnyFile } from '../../things/AnyFile.tsx';
import { spokenOf, versionsOf, waitingFiles } from '../../things/file-facts.ts';
import { Answered } from '../Answered.tsx';

interface Props { film: State; index: Index; thing?: string }

export function About({ film, index, thing }: Props) {
  const mine = thing ? index.talk(thing).filter((e) => e.kind === 'patron' && saidSomething(e) && (thing !== 'film' || e.links.includes('film')))
    .sort((a, b) => b.ts - a.ts) : [];
  const [newest, ...older] = mine;
  const open = lastWord(mine);
  // What lies in front of them now is not one of the earlier ones.
  const again = useRoute().query.get('f');
  const front = [...(thing ? waitingFiles(film, thing) : []), ...(again ? [again] : [])];
  const spoken = newest ? spokenOf(newest, index, film.choices) : [];
  const earlier = thing && thing !== 'film' ? versionsOf(thing, index, [...front, ...spoken]) : [];
  const files = (list: string[]) => list.length > 0 && <ul className="thing-rows">{list.map((f) => <li key={f}><AnyFile file={f} as="row" /></li>)}</ul>;
  const one = (e: Entry) => (
    <article key={e.id} className="about-said">
      <header>
        {e.grade ? <Mark grade={e.grade} /> : <b>You</b>}
        <time>{when(e.ts, !e.when || e.when.length !== 10)}{wordMark(e) && ` · ${wordMark(e)}`}</time>
      </header>
      <MarkedFrame e={e} />
      {e.body && <p className="about-words">{e.body}</p>}
      <SentPictures of={e.pictures} />
      {files(spokenOf(e, index, film.choices).filter((f) => !front.includes(f)))}
      {e === open && <button className="goon-in" title="Open your newest words again and add to them" onClick={() => goOn(e.again!)}>Go on</button>}
      <Answered e={e} film={film} index={index} />
    </article>
  );
  return (
    <Panel name="What it answers" icon="words" className="about" help="What you asked for last time, and what the crew did with it.">
      {newest ? one(newest) : <p className="nothing-yet">{thing ? `You have said nothing about ${index.nameOf(thing)} yet.` : 'Nothing to answer.'}</p>}
      {older.length > 0 && (
        <details key={thing} className="about-older">
          <summary>{older.length === 1 ? '1 older' : `${older.length} older`}</summary>
          {older.map(one)}
        </details>
      )}
      {earlier.length > 0 && (
        <Panel part name="Earlier versions" icon="film" help="What you were shown of this before. Each plays right here.">
          {files(earlier.map((m) => m.path))}
        </Panel>
      )}
    </Panel>
  );
}
