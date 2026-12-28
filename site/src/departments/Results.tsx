/** What was found: the page, where it stands, and the sentence with the words in it. */
import { useEffect, useRef, useState } from 'react';
import type { Hit, Hits } from '../../server/departments/shapes.ts';
import { addressOf, type Whose } from './address.ts';
import { door, useDoor } from './data.ts';
import { marked } from './found.ts';
import { Go } from './Go.tsx';
import { Waits } from './Waits.tsx';

const Marked = ({ text, words }: { text: string; words: string[] }) => marked(text, words).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text));

function Group({ name, hits, all, words, whose }: { name: string; hits: Hit[]; all: number; words: string[]; whose?: Whose }) {
  if (!hits.length) return null;
  return (
    <section className="dp-found">
      <h2>{name} <small>{all}</small></h2>
      <ul>
        {hits.map((h) => (
          <li key={h.path}>
            <Go to={addressOf(h.path, whose) ?? '#'}>
              <b><Marked text={h.title} words={words} /></b>
              <small>{h.place}</small>
              {h.found && <span><Marked text={h.found} words={words} /></span>}
            </Go>
          </li>
        ))}
      </ul>
      {all > hits.length && <p className="dp-quiet">The best {hits.length} of {all}. One more word finds fewer.</p>}
    </section>
  );
}

export function Results({ words, dept, whose, of }: { words: string; dept?: string; whose?: Whose; of: string }) {
  const asked = useDoor<Hits>(door.search(words, dept));
  // The last answer stands until the new one has come: the page does not blink at each letter.
  const last = useRef<Hits>(undefined);
  const [, again] = useState(0);
  useEffect(() => { if (asked.got) { last.current = asked.got; again((n) => n + 1); } }, [asked.got]);
  const got = asked.got ?? last.current;
  if (!got) return <Waits asked={asked} />;
  const own = <Group key="own" name={dept ? 'In their own pages' : 'In the departments’ own pages'} hits={got.own} all={got.ownAll} words={got.words} whose={whose} />;
  const research = <Group key="research" name="In the research" hits={got.research} all={got.researchAll} words={got.words} whose={whose} />;
  return (
    <div className="dp-results" data-title={`what was found for “${words}”`}>
      {got.own.length + got.research.length ? [research, own] : <p className="nothing-yet">Nothing in {of} has {words.includes(' ') ? 'all these words' : `“${words}”`}.</p>}
    </div>
  );
}
