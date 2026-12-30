/**
 * The page of the bell. Its regions: the list of all of it, alone in the middle; once a row is pressed that has no page
 * of its own, the list at the left and at the right that one thread, its film above, which stays, and the comments under
 * it, which scroll. On a phone one of the two stands there, and "Back" leads from the thread to the list.
 */
import { useEffect } from 'react';
import { PATRON } from '../../../core/formats/feed.ts';
import { saidIn, threadWith } from '../../shared/threads.ts';
import type { ViewProps } from '../film/view.ts';
import { Player } from '../shot/Player.tsx';
import { seekOn } from '../shot/on-screen.ts';
import { nameOfWho } from '../threads/names.ts';
import { OneThread } from '../threads/OneThread.tsx';
import { threadsIn } from '../threads/useThreads.ts';
import { mediaOf, nameless, nameOfFile } from '../things/file-facts.ts';
import { open } from '../things/open.ts';
import { fileThing } from '../things/thing.ts';
import { AnyPart } from '../things/AnyPart.tsx';
import { Panel } from '../ui/Panel.tsx';
import { usePhone } from '../ui/useNarrow.ts';
import { go } from '../route.ts';
import { NOTICES } from './lead.ts';
import { NoticeList, ReadAll } from './NoticeList.tsx';
import { useNotices } from './useNotices.ts';
import '../styles/bell.css';
import '../styles/threads.css';

function ThreadPlace({ said, film, index }: { said: string } & Pick<ViewProps, 'film' | 'index'>) {
  const thread = threadWith(threadsIn(film), said);
  if (!thread) return <Panel name="A thread" icon="words" main className="bl-thread" help="One thread."><p className="nothing-yet">This comment is not there any more.</p></Panel>;
  const { file } = thread;
  const place = thread.links[0] ?? 'film';
  const landed = saidIn(thread).find((s) => s.id === said)!;
  const second = landed.second ?? saidIn(thread).find((s) => s.id === landed.to)?.second;
  const { who, showing } = thread.first;
  const called = file ? nameOfFile(file, index) : index.nameOf(place);
  const name = who === PATRON ? 'Your words' : showing || !nameless(called) ? called : `A post by ${nameOfWho(who)}`;
  const jump = (path: string, at?: number) => { if (at === undefined || !seekOn(path, at)) open(fileThing(path, { at })); };
  return (
    <Panel name={name} icon="words" main className="bl-thread" help="One thread: its film, and all that was said."
      actions={<AnyPart id={place} as="line" />}>
      <div className="bl-open">
        {file && <div className="bl-film"><Player key={`${file}:${second}`} media={mediaOf(file, index)} notes={[]} start={second} still /></div>}
        <div className="bl-talk"><OneThread key={thread.id} thread={thread} landed={said} about={place} onFile={jump} bare={!!file} /></div>
      </div>
    </Panel>
  );
}

export function NoticesPage({ film, index, route }: Pick<ViewProps, 'film' | 'index' | 'route'>) {
  const { rows, read } = useNotices();
  const phone = usePhone();
  const { id } = route;
  useEffect(() => { document.querySelector('.bl-row.on')?.scrollIntoView({ block: 'nearest' }); }, [id]);
  const list = (
    <Panel name="Notifications" icon="bell" main={!id} className="bl-all-of-it" help="Replies to you, comments where you spoke, your name, and new films that wait for you." actions={<ReadAll rows={rows} read={read} />}>
      <NoticeList rows={rows} on={id} />
    </Panel>
  );
  if (!id) return <div className="page-bell">{list}</div>;
  if (phone) return <div className="page-bell one"><button type="button" className="bl-back" onClick={() => (history.length > 1 ? history.back() : go(NOTICES))}>‹ Back</button><ThreadPlace said={id} film={film} index={index} /></div>;
  return <div className="page-bell two">{list}<ThreadPlace said={id} film={film} index={index} /></div>;
}
