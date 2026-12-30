/**
 * One thread, from the top: who began it and what they said; the picture or the film; the comments beneath, an answer
 * set in behind what it answers; at the foot the field, once "Reply" was pressed.
 */
import { useLayoutEffect, useRef } from 'react';
import { PATRON } from '../../../core/formats/feed.ts';
import type { Thread } from '../../shared/threads.ts';
import { AnyFile } from '../things/AnyFile.tsx';
import { AnyPart } from '../things/AnyPart.tsx';
import { open } from '../things/open.ts';
import { fileThing } from '../things/thing.ts';
import { Thumb } from '../ui/Thumb.tsx';
import { Comments, FieldUnder, useAnswering } from './Comments.tsx';
import { didOf } from './names.ts';
import { OneSaid } from './OneSaid.tsx';

interface Props {
  thread: Thread;
  /** the very comment they came for */
  landed?: string;
  /** the thing whose page this is: only another one is named */
  about?: string;
  /** brings a film to the screen of this page; else it opens over the page */
  onFile?: (file: string, second?: number) => void;
  /** the film stands large above it already */
  bare?: boolean;
}

export function OneThread({ thread, landed, about, onFile, bare }: Props) {
  const { first, file } = thread;
  const [to, setTo] = useAnswering(thread);
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (landed) box.current?.querySelector('.landed')?.scrollIntoView({ block: 'center' });
  }, [landed]);
  const jump = file ? (second?: number) => (onFile ? onFile(file, second) : open(fileThing(file, { at: second }))) : undefined;
  const mine = first.who === PATRON;
  const picture = file && !bare && (mine
    ? <div className="th-about"><AnyFile file={file} at={first.second} as="row" /></div>
    : <div className="th-file">{onFile ? <button type="button" className="th-still" title="Watch it here" onClick={() => onFile(file)}><Thumb path={file} width={760} /></button> : <AnyFile file={file} as="still" />}</div>);
  return (
    <section className="th" ref={box}>
      {thread.links[0] && thread.links[0] !== about && <p className="th-where"><AnyPart id={thread.links[0]} as="line" /></p>}
      <OneSaid said={first} did={didOf(thread)} landed={first.id === landed} onSecond={jump} onReply={() => setTo(first)}>{picture}</OneSaid>
      <FieldUnder said={first} to={to} thread={thread} onClose={() => setTo(undefined)} />
      <Comments thread={thread} to={to} onTo={setTo} landed={landed} onSecond={jump} />
    </section>
  );
}
