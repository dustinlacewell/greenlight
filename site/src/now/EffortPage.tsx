/** One effort: its head, its tabs, and at the bottom, always in sight, the field for a word about it. */
import { useLayoutEffect, useRef } from 'react';
import type { EffortRow } from '../../shared/effort.ts';
import { go } from '../route.ts';
import { sayingOn } from '../things/saying-on.ts';
import { NoteField } from '../things/NoteField.tsx';
import { Link } from '../ui/Link.tsx';
import { usePhone } from '../ui/useNarrow.ts';
import { effortAt, tabOf, TABS, type Tab } from './address.ts';
import { AllTab } from './AllTab.tsx';
import { EffortHead } from './EffortHead.tsx';
import { MediaTab } from './MediaTab.tsx';
import { PostsTab, usePosts } from './PostsTab.tsx';
import { TalkTab } from './TalkTab.tsx';
import { WordsTab } from './WordsTab.tsx';

export interface TabProps { row: EffortRow; read?: string }
const PAGES: Record<Tab, (p: TabProps) => React.ReactNode> = { all: AllTab, posts: PostsTab, media: MediaTab, talk: TalkTab, words: WordsTab };

const Tabs = ({ row, on }: { row: EffortRow; on: Tab }) => {
  const posts = usePosts(row).length;
  const count: Partial<Record<Tab, number>> = { ...row.has, posts };
  return (
    <nav className="effort-tabs" aria-label={`Parts of ${row.name}`}>
      {TABS.filter((t) => t.id !== 'posts' || posts || on === 'posts').map((t) => (
        <Link key={t.id} to={effortAt(row.id, t.id)} className={t.id === on ? 'on' : ''} aria-current={t.id === on ? 'page' : undefined}>
          {t.name}{!!count[t.id] && <i>{count[t.id]}</i>}
        </Link>
      ))}
    </nav>
  );
};

export function EffortPage({ row, tab, read }: { row: EffortRow; tab?: string; read?: string }) {
  const on = tabOf(tab);
  const Page = PAGES[on];
  const phone = usePhone();
  const room = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  // Another tab, or another talk, begins at its beginning, with the tabs still in sight.
  useLayoutEffect(() => {
    if (first.current) { first.current = false; return; }
    const top = bar.current!.offsetTop;
    if (room.current!.scrollTop > top) room.current!.scrollTop = top;
  }, [on, read]);
  return (
    <main className="effort">
      {phone && (
        <header className="effort-top">
          <button type="button" aria-label="Back to all efforts" onClick={() => go('/')}>‹</button>
          <h1>{row.name}</h1>
        </header>
      )}
      <div className="effort-room" ref={room}>
        <EffortHead key={row.id} row={row} named={!phone} />
        <div className="effort-bar" ref={bar}><Tabs row={row} on={on} /></div>
        <div className={`effort-tab is-${on}`}><Page row={row} read={read} /></div>
      </div>
      <footer className="effort-say" data-help="What you write here goes to the director, as a note about this effort.">
        <NoteField key={row.id} thing={row.thing ?? 'film'} draft={`effort|${row.id}`} called={row.name} says={(words) => sayingOn(row.name, words)} ask="Say something about this" />
      </footer>
    </main>
  );
}
