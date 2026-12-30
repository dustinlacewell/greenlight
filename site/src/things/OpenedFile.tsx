/** An opened file: large at the left; at the right who made it, the conversation around it, and at the foot a note. */
import type { CSSProperties, ReactNode } from 'react';
import type { MadeCell } from '../../server/model/made-types.ts';
import type { Mark as Point } from '../film/view.ts';
import type { Playback } from '../shot/playback.ts';
import { FileTalk } from '../history/around/FileTalk.tsx';
import { useAround } from '../history/around/useAround.ts';
import { Link } from '../ui/Link.tsx';
import { titleOf } from '../ui/title.ts';
import { AnyFile } from './AnyFile.tsx';
import { middle } from './cell.ts';
import type { FileFacts } from './file-facts.ts';
import { useHere } from './here.tsx';
import { FileHead, madeFor } from './FileHead.tsx';
import { Frame } from './Frame.tsx';
import { NoteField } from './NoteField.tsx';
import type { Head } from './Opened.tsx';
import { useToCard, useWaits } from './waits.ts';
import { yoursOf } from './yours.tsx';

/** `cell`: of a sheet it is this one still. `tall`: how high the picture is for its width, once that is known. */
interface Props { facts: FileFacts; head?: Head; playback?: Playback; mark?: Point; onUnmark?: () => void; cell?: MadeCell; tall?: number; children: ReactNode }

export function OpenedFile({ facts, head, playback, mark, onUnmark, cell, tall, children }: Props) {
  const { index } = useHere();
  const { media, thing, versions } = facts;
  const { got: around, lost } = useAround(media.path);
  // Where nobody gave it a name, only the folder it lies in, it goes by what it was made for, and by whom.
  const nameless = facts.name === titleOf(media.path, index);
  const name = head?.name ?? (nameless ? madeFor(around) ?? facts.name : facts.name);
  const answer = useToCard(useWaits(media.path));
  const page = index.versioned(thing) || index.scene(thing) ? index.href(thing) : undefined;
  return (
    <Frame name={name} place={page && !name.includes(index.nameOf(thing)) && index.nameOf(thing)}
      acts={<>
        {answer && <button className="opened-answer" title="Its card in Judge, where the marks are" onClick={answer}>Give your answer</button>}
        {page && <Link className="button" to={index.versioned(thing) && !cell ? `${page}?v=${encodeURIComponent(media.path)}` : page}>Open its page</Link>}
      </>}>
      <div className={`opened-stage${tall ? ' fills' : ''}`} style={tall ? { '--tall': tall } as CSSProperties : undefined}>{children}</div>
      <div className="opened-side is-talk">
        <FileHead of={around} made={media.mtime} lead={head?.lead} />
        <FileTalk key={media.path} file={media.path} around={around} lost={lost} yours={yoursOf(facts, playback)}
          below={versions.length > 0 && (
            <section>
              <h3 className="tk-title">Other versions</h3>
              <ul className="thing-rows">{versions.map((m) => <li key={m.path}><AnyFile file={m.path} as="row" swaps /></li>)}</ul>
            </section>
          )} />
        <NoteField thing={thing} file={media.path} playback={playback} mark={mark} within={cell && middle(media.path, cell)} onUnmark={onUnmark} />
      </div>
    </Frame>
  );
}
