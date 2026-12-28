/** The talk as a talk: theirs on the right, ours on the left, the newest at the foot. The crew's paper above it, folded. */
import { useRef, type ReactNode } from 'react';
import { thumbUrl } from '../../api.ts';
import { goOn } from '../../deck/goOn.ts';
import { HeartOn } from '../../heart/Heart.tsx';
import { MarkedFrame } from '../../markup/Marked.tsx';
import { SentPictures } from '../../pictures/SentPictures.tsx';
import { length, when } from '../../ui/format.ts';
import type { Bubble } from './talk.ts';
import { useNewest } from './useNewest.ts';

interface Props { above?: ReactNode; said: Bubble[]; onFile: (path: string, second?: number) => void }

export function ShotTalk({ above, said, onFile }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  useNewest(list, foot, said.length);
  return (
    <div className="talk-list" ref={list}>
      {above}
      {said.length === 0 && <p className="quiet">Nothing said about it yet.</p>}
      {said.map((b) => (
        <article key={b.id} className={b.mine ? 'bubble mine' : 'bubble'}>
          {b.file && !b.mine && (
            <HeartOn className="on-shown" file={b.file}>
            <button className="shown-file" onClick={() => onFile(b.file!)} aria-label="Look at this one">
              <img src={thumbUrl(b.file, undefined, 780)} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.closest<HTMLElement>('.heart-on')!.hidden = true; }} />
            </button>
            </HeartOn>
          )}
          {b.marked && <MarkedFrame e={{ note: { done: false, marked: b.marked, second: b.second } }} />}
          <p className={b.again ? 'open-again' : undefined} onClick={b.again && (() => goOn(b.again!))}>
            {b.grade && <b>{b.grade[0].toUpperCase() + b.grade.slice(1)}. </b>}
            {b.second !== undefined && b.file && !b.marked && <button className="second" onClick={() => onFile(b.file!, b.second)}>at {length(b.second)}</button>}
            {b.text}
            {b.ts > 0 && <time> {when(b.ts, !b.dayOnly)}</time>}
            {b.mark && <span className="word-mark"> · {b.mark}</span>}
          </p>
          <SentPictures of={b.pictures} />
          {b.again && <button className="goon-in" onClick={() => goOn(b.again!)}>Go on</button>}
        </article>
      ))}
      <div ref={foot} className="talk-foot" />
    </div>
  );
}
