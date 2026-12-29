/** What was made on a piece that day and nobody has put up: the newest of it large, the ones before in a row, and the way to the whole story. */
import { useState } from 'react';
import type { Beat, Story } from '../../shared/history.ts';
import { Heart } from '../heart/Heart.tsx';
import { historyAt } from '../history/address.ts';
import { AnyFile } from '../things/AnyFile.tsx';
import { countOf, hour, hours } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { plain } from '../ui/words.ts';
import { Screen } from './Screen.tsx';
import { FolderRound } from '../things/ToFolder.tsx';

const BEFORE = 4;

/** "3 films", "12 pictures and films" */
function muchOf(made: Beat[]): string {
  const kinds = new Set(made.map((b) => b.file!.kind));
  return kinds.size > 1 ? `${made.length} pictures and films` : countOf(made.length, kinds.has('video') ? 'film' : 'picture');
}

export function MadePost({ story, made, day }: { story: Story; made: Beat[]; day: string }) {
  const [from, setFrom] = useState<{ second?: number; beat: Beat }>();
  // The film that was started stays, also when a newer one of its piece comes.
  const last = from?.beat ?? made[made.length - 1];
  const file = last.file!;
  return (
    <article className="hm-post" data-post={`${day} ${story.id}`}>
      <h3>{story.page ? <Link to={story.page}>{story.name}</Link> : story.name}</h3>
      <p className="hm-by">{last.who} made {muchOf(made)}{last.hourless ? '' : <time>{hour(last.ts)}</time>}</p>
      {last.words && <p className="hm-says">{hours(plain(last.words))}</p>}
      <Screen file={file.path} mtime={file.mtime} from={from} onPlay={(second) => setFrom({ second, beat: last })} />
      {made.length > 1 && <ul className="hm-before">{made.slice(-1 - BEFORE, -1).reverse().map((b) => <li key={b.file!.path}><AnyFile file={b.file!.path} as="still" /></li>)}</ul>}
      <div className="hm-under">
        <Heart file={file.path} /><FolderRound file={file.path} />
        <Link className="hm-count" to={historyAt({ day, story: story.id })}>The whole story</Link>
      </div>
    </article>
  );
}
