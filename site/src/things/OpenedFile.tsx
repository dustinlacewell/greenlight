/** An opened file: large at the left; at the right the talk about it (FilePanel.tsx). */
import type { CSSProperties, ReactNode } from 'react';
import type { MadeCell } from '../../server/model/made-types.ts';
import type { Mark as Point } from '../film/view.ts';
import type { Playback } from '../shot/playback.ts';
import { useAround } from '../history/around/useAround.ts';
import { Link } from '../ui/Link.tsx';
import { titleOf } from '../ui/title.ts';
import type { FileFacts } from './file-facts.ts';
import { useHere } from './here.tsx';
import { madeFor } from './FileHead.tsx';
import { FilePanel } from './FilePanel.tsx';
import { Frame } from './Frame.tsx';
import type { Head } from './Opened.tsx';
import { useToCard, useWaits } from './waits.ts';

/** `cell`: of a sheet it is this one still. `tall`: how high the picture is for its width, once that is known. */
interface Props { facts: FileFacts; head?: Head; playback?: Playback; mark?: Point; onUnmark?: () => void; cell?: MadeCell; tall?: number; children: ReactNode }

export function OpenedFile({ facts, head, playback, mark, onUnmark, cell, tall, children }: Props) {
  const { index } = useHere();
  const { media, thing } = facts;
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
      <FilePanel key={media.path} facts={facts} around={around} lost={lost} lead={head?.lead} playback={playback} mark={mark} onUnmark={onUnmark} cell={cell} />
    </Frame>
  );
}
