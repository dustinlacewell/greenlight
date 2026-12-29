/**
 * One thread, from the top: who began it and what they said; the picture or the film; the comments beneath, an answer
 * set in behind what it answers; at the foot the field, once "Reply" was pressed.
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { PATRON } from '../../shared/feed.ts';
import { saidIn, type Said, type Thread } from '../../shared/threads.ts';
import { kept } from '../deck/kept.ts';
import { AnyFile } from '../things/AnyFile.tsx';
import { AnyPart } from '../things/AnyPart.tsx';
import { open } from '../things/open.ts';
import { fileThing } from '../things/thing.ts';
import { countOf } from '../ui/format.ts';
import { Thumb } from '../ui/Thumb.tsx';
import { AnswerBox, draftOf } from './AnswerBox.tsx';
import { didWhat } from './names.ts';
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

/** More than these are folded, the newest left in sight. */
const SHOWN = 4;

export function OneThread({ thread, landed, about, onFile, bare }: Props) {
  const { first, rest, file } = thread;
  const [to, setTo] = useState<Said | undefined>(() => saidIn(thread).find((s) => kept(draftOf(thread, s), '')));
  const [all, setAll] = useState(rest.length <= SHOWN + 1 || rest.some((s) => s.id === landed));
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (landed) box.current?.querySelector('.landed')?.scrollIntoView({ block: 'center' });
  }, [landed]);
  const jump = file ? (second?: number) => (onFile ? onFile(file, second) : open(fileThing(file, { at: second }))) : undefined;
  const mine = first.who === PATRON;
  const shown = all ? rest : rest.slice(-SHOWN);
  const field = (said: Said) => to?.id === said.id && <AnswerBox thread={thread} to={said} onClose={() => setTo(undefined)} />;
  const picture = file && !bare && (mine
    ? <div className="th-about"><AnyFile file={file} at={first.second} as="row" /></div>
    : <div className="th-file">{onFile ? <button type="button" className="th-still" title="Watch it here" onClick={() => onFile(file)}><Thumb path={file} width={760} /></button> : <AnyFile file={file} as="still" />}</div>);
  const line = (said: Said, did?: string) => (
    <OneSaid said={said} did={did} deep={!!said.to} landed={said.id === landed} onSecond={jump} onReply={() => setTo(said)}>{said === first && picture}</OneSaid>
  );
  return (
    <section className="th" ref={box}>
      {thread.links[0] && thread.links[0] !== about && <p className="th-where"><AnyPart id={thread.links[0]} as="line" /></p>}
      {line(first, mine ? undefined : first.showing ? 'showed it to you' : didWhat(thread.kind))}
      {field(first)}
      {rest.length > 0 && (
        <div className="th-rest">
          {!all && <button type="button" className="th-older" onClick={() => setAll(true)}>{countOf(rest.length - SHOWN, 'earlier comment')}</button>}
          {shown.map((s) => <div key={s.id}>{line(s, s.showing ? 'showed it to you' : undefined)}{field(s)}</div>)}
        </div>
      )}
    </section>
  );
}
