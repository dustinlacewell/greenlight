/** What they said, whole, with the frame they drew on, and what came of it. */
import { Answered } from '../desk/Answered.tsx';
import { MarkedFrame } from '../markup/Marked.tsx';
import { SentPictures } from '../pictures/SentPictures.tsx';
import { useHere } from '../things/here.tsx';
import { entryWith } from '../things/said-facts.ts';
import { Mark } from '../ui/Mark.tsx';

export function YourWords({ ids, fallback }: { ids: string[]; fallback?: string }) {
  const { film, index } = useHere();
  const all = ids.flatMap((id) => entryWith(id, index.talk('film')) ?? entryWith(id, film.entries) ?? []);
  if (!all.length) return fallback ? <p className="hy-yours">{fallback}</p> : null;
  return (
    <ul className="hy-words-all">
      {all.map((e) => (
        <li key={e.id}>
          {e.grade && <Mark grade={e.grade} />}
          <MarkedFrame e={e} />
          {e.body && <p className="hy-yours">{e.body}</p>}
          <SentPictures of={e.pictures} />
          {(e.note || e.came) && <Answered e={e} film={film} index={index} />}
        </li>
      ))}
    </ul>
  );
}
