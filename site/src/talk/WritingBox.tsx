/** Where they write. Words, pictures and what they point at stay here until they are sent, also over a new start. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Point } from '../../shared/director.ts';
import { replyWords, type Quote } from '../../shared/reply.ts';
import { keep, kept, settled, useKept } from '../deck/kept.ts';
import { Key } from '../console/Key.tsx';
import { Slot } from '../console/Slot.tsx';
import { Icon } from '../deck/icons.tsx';
import { PictureField } from '../pictures/PictureField.tsx';
import { usePictures } from '../pictures/usePictures.ts';
import { messageId, type Outgoing } from '../director/outbox.ts';
import { PointAt } from './PointAt.tsx';
import { Quoted } from './Reply.tsx';
import { PointWords } from './TalkList.tsx';

const NAME = 'director';
/** A finger's keyboard has no Shift+Enter: there Enter is a new line. */
const byKeys = () => matchMedia('(pointer: fine)').matches;

interface Props { /** what the address points at */ from?: Point; quote?: Quote; onUnquote: () => void; onSend: (one: Outgoing) => void }

export function WritingBox({ from, quote, onUnquote, onSend }: Props) {
  const [words, setWords, sent] = useKept(NAME);
  const pics = usePictures(NAME);
  const [on, setOn] = useState<Point | undefined>(() => from ?? kept<Point | undefined>(`${NAME}.on`, undefined));
  const [choosing, setChoosing] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const point = (next?: Point) => { keep(`${NAME}.on`, next); setOn(next); };
  useLayoutEffect(() => {
    const el = field.current!;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [words]);
  // Chosen in the talk above: what they write next is the reply. One that was kept from before does not take the field.
  const first = useRef(quote);
  useEffect(() => { if (quote && quote !== first.current) field.current!.focus(); }, [quote]);
  const ready = (!!words.trim() || pics.any) && !pics.busy;
  const send = async () => {
    // A phone's keyboard or dictation hands over its last word only when the field lets go.
    const all = byKeys() ? words : await settled(field.current);
    if (!all.trim() && !pics.any) return;
    onSend({ id: messageId(), words: replyWords(quote, all.trim()), ...(quote ? { to: quote.to } : {}), ...(on ? { on } : {}), ...(pics.any ? { pictures: pics.ids } : {}) });
    sent(all);
    pics.sent(pics.ids);
    point(undefined);
    onUnquote();
  };
  return (
    <div className="dt-writing" data-help="Write to the director. Put a picture in by pasting or dropping it. Point at a shot, or at one second of a film.">
      {quote && <div className="dt-quote-chip"><Icon name="reply" size={16} /><Quoted quote={quote} />
        <Key sign="no" signSize={12} aria-label="Do not reply to it" title="Take it off" onClick={onUnquote} /></div>}
      {on && <div className="dt-point-chip"><Icon name="film" size={16} /><span className="dt-point"><PointWords on={on} /></span>
        <Key sign="no" signSize={12} aria-label="Do not point at it" title="Take it off" onClick={() => point(undefined)} /></div>}
      <div className="dt-writing-line">
        <PictureField pics={pics} alone keys>
          <Slot><textarea ref={field} data-kept rows={1} value={words} placeholder="Write to the director" aria-label="Write to the director" onChange={(e) => setWords(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && byKeys()) { e.preventDefault(); if (ready) void send(); } }} /></Slot>
          <Key sign="shotOn" aria-label="Point at a shot or a film" title="Point at a shot or a film" onClick={() => setChoosing(true)} />
        </PictureField>
        <Key kind="main" className="dt-send" disabled={!ready} onClick={() => void send()}>Send</Key>
      </div>
      {choosing && <PointAt onClose={() => setChoosing(false)} onPoint={(next) => { point(next); setChoosing(false); field.current?.focus(); }} />}
    </div>
  );
}
