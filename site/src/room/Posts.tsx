/** What was said about the shot, the newest first. Every remark can be answered where it stands. */
import { useEffect, useRef, useState } from 'react';
import { pictureOf } from '../../shared/marked.ts';
import { saidIn, type Said, type Thread } from '../../shared/threads.ts';
import type { Media } from '../../shared/types.ts';
import { production } from '../production.ts';
import { Comments, FieldUnder, useAnswering } from '../threads/Comments.tsx';
import { didOf } from '../threads/names.ts';
import { OneSaid } from '../threads/OneSaid.tsx';
import '../styles/threads.css';
import { Of } from './Of.tsx';

const PAGE = 15;
const LONG = 250;
/** so long it stays lit, once the page has gone to it */
const LIT_MS = 1600;
const NEVER = () => {};

/** A thread that was asked for by its face on the strip; `n` counts, so that the same one can be asked for again. */
export interface Reached { thread: string; n: number }
interface Shared {
  /** the very remark the address names */
  landed?: string;
  /** how a file is called here, and what is known of it */
  known: (file: string) => { media: Media; name: string };
  onFile: (file: string, second?: number) => void;
  /** the file that is large beside the talk: no small picture of it */
  here?: string;
}

function Post({ thread, reached, landed, known, onFile, here }: Shared & { thread: Thread; reached?: number }) {
  const { first, file } = thread;
  const [to, setTo] = useAnswering(thread);
  const [lit, setLit] = useState(false);
  const post = useRef<HTMLElement>(null);
  const still = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  useEffect(() => {
    if (!reached) return;
    post.current!.scrollIntoView({ block: 'nearest', behavior: still() });
    setLit(true);
    const dark = setTimeout(() => setLit(false), LIT_MS);
    return () => clearTimeout(dark);
  }, [reached]);
  useEffect(() => { if (landed) post.current?.querySelector('.landed')?.scrollIntoView({ block: 'center' }); }, [landed]);
  const jump = file ? (second?: number) => onFile(file, second) : undefined;
  const drawn = pictureOf(first.marked);
  // Its second and its drawing stand on the small picture. Without one they stand with the words; a drawing that is large already does not.
  const pictured = file && (!here || (file !== here && drawn !== here)) ? file : undefined;
  const words: Said = pictured ? { ...first, second: undefined, marked: undefined } : here && drawn === here ? { ...first, marked: undefined } : first;
  const answer = production.readonly ? undefined : (said: Said) => () => setTo(said);
  return (
    <article className={`sp-post${lit ? ' lit' : ''}`} ref={post}>
      <OneSaid said={words} most={LONG} did={didOf(thread)} landed={first.id === landed} onSecond={jump} onReply={answer?.(first)}>
        {pictured && <Of {...known(pictured)} said={first} onOpen={() => onFile(pictured, first.second)} />}
      </OneSaid>
      <FieldUnder said={first} to={to} thread={thread} onClose={() => setTo(undefined)} />
      <Comments thread={thread} to={to} onTo={answer ? setTo : NEVER} fixed={!answer} landed={landed} onSecond={jump} />
    </article>
  );
}

interface Props extends Shared { threads: Thread[]; reached?: Reached; empty: string }

export function Posts({ threads, reached, empty, ...shared }: Props) {
  const [many, setMany] = useState(PAGE);
  const placeOf = (is: (t: Thread) => boolean) => threads.findIndex(is);
  const shown = Math.max(many, 1 + placeOf((t) => t.id === reached?.thread), 3 + placeOf((t) => saidIn(t).some((s) => s.id === shared.landed)));
  if (!threads.length) return <p className="sp-none">{empty}</p>;
  return (
    <>
      {threads.slice(0, shown).map((t) => <Post key={t.id} thread={t} reached={reached?.thread === t.id ? reached.n : undefined} {...shared} />)}
      {threads.length > shown && <button type="button" className="sp-all" onClick={() => setMany(shown + PAGE)}>Older</button>}
    </>
  );
}
