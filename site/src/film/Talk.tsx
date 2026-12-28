/** Everything said about the chosen thing, newest first, and the box for a note at the foot. */
import { useState } from 'react';
import type { Entry, State, TalkKind } from '../../shared/types.ts';
import { PlaceTalk } from '../history/around/PlaceTalk.tsx';
import { usePlaceTalks } from '../history/around/useAround.ts';
import type { Index } from '../film-index.ts';
import type { Steering } from '../steering.ts';
import { goOn } from '../deck/goOn.ts';
import { lastWord, wordMark } from '../deck/last.ts';
import { when } from '../ui/format.ts';
import { plain } from '../ui/words.ts';
import { Folded } from '../ui/Folded.tsx';
import { Mark } from '../ui/Mark.tsx';
import { Markdown } from '../ui/Markdown.tsx';
import { MarkedFrame } from '../markup/Marked.tsx';
import { SentPictures } from '../pictures/SentPictures.tsx';
import { AnyFile } from '../things/AnyFile.tsx';
import { AnyPart } from '../things/AnyPart.tsx';
import type { Mark as Spot } from './FilmView.tsx';
import { CameLine } from './CameLine.tsx';
import { NoteBox } from './NoteBox.tsx';

const KINDS: Record<TalkKind, string> = { patron: 'You', director: 'Director', maker: 'Maker', shown: 'Shown' };
interface Props { film: State; index: Index; thing: string; mark?: Spot; clearMark: () => void; since: number; steering: Steering }

interface One { e: Entry; fresh: boolean; about: string; film: State; index: Index; newest?: boolean }

function Said({ e, fresh, about, film, index, newest }: One) {
  const [open, setOpen] = useState(false);
  const where = e.links[0] && e.links[0] !== about ? index.nameOf(e.links[0]) : '';
  return (
    <article className={`said k-${e.kind}${fresh ? ' fresh' : ''}`}>
      <header>
        <b>{KINDS[e.kind]}</b>
        {!['patron', 'director', 'maker'].includes(e.who) && <span>{e.who}</span>}
        {e.grade && <Mark grade={e.grade} />}
        <time>{when(e.ts, !e.when || e.when.length !== 10)}</time>
      </header>
      {where && <p className="where"><AnyPart id={e.links[0]} as="line" says={where} /></p>}
      {e.file && (
        <div className="about-file"><AnyFile file={e.file} at={e.note?.second} as="row" /></div>
      )}
      <MarkedFrame e={e} />
      <div className={`body${open ? ' open' : ''}`} onClick={() => setOpen(true)}>
        {e.title && <p className="title">{e.title}</p>}
        <Markdown own={e.kind === 'patron'} text={(e.kind === 'patron' ? e.body : plain(e.body)).replace(/^- \[ \]/gm, '-').replace(/^- \[x\]/gim, '- (answered)')} />
      </div>
      <SentPictures of={e.pictures} />
      {e.body.length > 260 && <button className="more" onClick={() => setOpen(!open)}>{open ? 'Less' : 'All of it'}</button>}
      {e.came && <CameLine key={e.came.ts} e={e} film={film} index={index} />}
      {wordMark(e) && <p className="word-mark">{wordMark(e)}</p>}
      {e.note?.before && <p className="answer">→ {e.note.before} <span className="word-mark">(before you finished it)</span></p>}
      {e.note && (e.note.done
        ? <p className="answer">{e.note.answer ? `→ ${e.note.answer}` : 'Done.'}</p>
        : <p className="answer open">The director has not answered yet.</p>)}
      {newest && <button className="goon-in" onClick={() => goOn(e.again!)}>Go on</button>}
    </article>
  );
}

export function Talk({ film, index, thing, mark, clearMark, since, steering }: Props) {
  const [many, setMany] = useState(40);
  const all = index.talk(thing);
  // What the patron wrote and what was shown to them stands open; the crew's own talk waits behind one line.
  const theirs = (e: Entry) => e.kind === 'patron' || e.kind === 'shown';
  const shown = all.filter(theirs);
  const crew = all.filter((e) => !theirs(e));
  const last = lastWord(all);
  // Where rooms talked about it their talk stands first; the patron's own words are the other tab.
  const rooms = !!usePlaceTalks(thing).got?.talks.length;
  const [tab, setTab] = useState<'talk' | 'yours'>('talk');
  const shows = rooms ? tab : 'yours';
  return (
    <aside className={rooms ? 'region talk talk-tabbed' : 'region talk'}>
      {rooms ? (
        <div className="tk-tabs" role="tablist">
          {([['talk', 'The talk'], ['yours', 'Your words']] as const).map(([id, name]) => (
            <button key={id} type="button" role="tab" aria-selected={shows === id} onClick={() => setTab(id)}>{name}</button>
          ))}
        </div>
      ) : (
        <header className="region-head">
          <h3>What was said</h3>
        </header>
      )}
      {shows === 'talk' ? <div className="said-scroll"><PlaceTalk key={thing} id={thing} /></div> : <div className="said-list">
        {shown.slice(0, many).map((e) => <Said key={e.id} newest={e === last} e={e} about={thing} film={film} index={index} fresh={e.kind !== 'patron' && e.ts > since} />)}
        {shown.length === 0 && <p className="nothing-yet">Nothing from you about {index.nameOf(thing)} yet.</p>}
        {shown.length > many && <button className="more wide" onClick={() => setMany(many + 60)}>Older</button>}
        {crew.length > 0 && (
          <Folded title="What the crew wrote">
            {crew.slice(0, many).map((e) => <Said key={e.id} e={e} about={thing} film={film} index={index} fresh={e.ts > since} />)}
          </Folded>
        )}
      </div>}
      <NoteBox key={film.title} thing={thing} name={index.nameOf(thing)} mark={mark} clearMark={clearMark} steering={steering} />
    </aside>
  );
}
