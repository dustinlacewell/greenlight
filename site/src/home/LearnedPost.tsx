/** What a department learned from its work, in its own words, and the pages of its own that changed because of it. */
import type { LookedBack } from '../../shared/history.ts';
import { addressOf, roomAt } from '../departments/address.ts';
import { hour, hours } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { plain } from '../ui/words.ts';

/** The post says "Learned" itself. */
export const learnedWords = (said: string): string => hours(plain(said)).replace(/^we (?:have )?learned:?\s+(?:that\s+)?/i, '');

export function LearnedPost({ back, dept }: { back: LookedBack; dept: { id: string; name: string } }) {
  return (
    <article className="hm-post" data-post={back.path}>
      <h3><Link to={roomAt(dept.id)}>{dept.name}</Link></h3>
      <p className="hm-by">changed how it works<time>{hour(back.ts)}</time></p>
      <p className="hm-says">Learned: {learnedWords(back.said)}</p>
      <ul className="hm-learned">{back.changed.map((c) => <li key={c.path}><Link to={addressOf(c.page!, { id: dept.id, digs: [] })!}>{c.name}</Link></li>)}</ul>
    </article>
  );
}
