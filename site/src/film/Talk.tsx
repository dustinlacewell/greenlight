/** The feed of the chosen thing: its posts with the comments beneath, newest first; what the crew wrote, folded; the box for a new note at the foot. */
import { useState } from 'react';
import type { Entry, State, TalkKind } from '../../shared/types.ts';
import { PlaceTalk } from '../history/around/PlaceTalk.tsx';
import { usePlaceTalks } from '../history/around/useAround.ts';
import type { Index } from '../film-index.ts';
import type { Steering } from '../steering.ts';
import { when } from '../ui/format.ts';
import { plain } from '../ui/words.ts';
import { Folded } from '../ui/Folded.tsx';
import { Markdown } from '../ui/Markdown.tsx';
import { AnyFile } from '../things/AnyFile.tsx';
import { AnyPart } from '../things/AnyPart.tsx';
import { ThreadList } from '../threads/ThreadList.tsx';
import { threadsAbout } from '../threads/useThreads.ts';
import type { Mark as Spot } from './FilmView.tsx';
import { NoteBox } from './NoteBox.tsx';

const KINDS: Partial<Record<TalkKind, string>> = { director: 'Director', maker: 'Maker' };
interface Props { film: State; index: Index; thing: string; mark?: Spot; clearMark: () => void; since: number; steering: Steering;
  /** the comment they came for */
  landed?: string;
  /** brings a film to the screen of this page */
  onFile?: (file: string, second?: number) => void;
}

interface One { e: Entry; fresh: boolean; about: string; index: Index }

function Said({ e, fresh, about, index }: One) {
  const [open, setOpen] = useState(false);
  const where = e.links[0] && e.links[0] !== about ? index.nameOf(e.links[0]) : '';
  return (
    <article className={`said k-${e.kind}${fresh ? ' fresh' : ''}`}>
      <header>
        <b>{KINDS[e.kind]}</b>
        {!['patron', 'director', 'maker'].includes(e.who) && <span>{e.who}</span>}
        <time>{when(e.ts, !e.when || e.when.length !== 10)}</time>
      </header>
      {where && <p className="where"><AnyPart id={e.links[0]} as="line" says={where} /></p>}
      {e.file && (
        <div className="about-file"><AnyFile file={e.file} at={e.note?.second} as="row" /></div>
      )}
      <div className={`body${open ? ' open' : ''}`} onClick={() => setOpen(true)}>
        {e.title && <p className="title">{e.title}</p>}
        <Markdown text={plain(e.body).replace(/^- \[ \]/gm, '-').replace(/^- \[x\]/gim, '- (answered)')} />
      </div>
      {e.body.length > 260 && <button className="more" onClick={() => setOpen(!open)}>{open ? 'Less' : 'All of it'}</button>}
    </article>
  );
}

export function Talk({ film, index, thing, mark, clearMark, since, steering, landed, onFile }: Props) {
  // The crew's own pages wait behind one line.
  const crew = index.talk(thing).filter((e) => e.kind !== 'patron' && e.kind !== 'shown');
  const rooms = !!usePlaceTalks(thing).got?.talks.length;
  const [tab, setTab] = useState<'talk' | 'posts'>('posts');
  const shows = rooms ? tab : 'posts';
  return (
    <aside className={rooms ? 'region talk talk-tabbed' : 'region talk'}>
      {rooms ? (
        <div className="tk-tabs" role="tablist">
          {([['posts', 'Posts'], ['talk', 'The crew’s talk']] as const).map(([id, name]) => (
            <button key={id} type="button" role="tab" aria-selected={shows === id} onClick={() => setTab(id)}>{name}</button>
          ))}
        </div>
      ) : (
        <header className="region-head">
          <h3>What was said</h3>
        </header>
      )}
      {shows === 'talk' ? <div className="said-scroll"><PlaceTalk key={thing} id={thing} /></div> : <div className="said-list">
        <ThreadList threads={threadsAbout(film, index, thing)} about={thing} landed={landed} onFile={onFile} empty={`Nothing about ${index.nameOf(thing)} yet.`} />
        {crew.length > 0 && (
          <Folded title="What the crew wrote">
            {crew.slice(0, 40).map((e) => <Said key={e.id} e={e} about={thing} index={index} fresh={e.ts > since} />)}
          </Folded>
        )}
      </div>}
      <NoteBox key={film.title} thing={thing} name={index.nameOf(thing)} mark={mark} clearMark={clearMark} steering={steering} />
    </aside>
  );
}
