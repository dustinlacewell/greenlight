/** The well they write in, always of one size: at its left a shot and a picture to put in, at its right Send. What goes with the words stands in the strip over the talk. Words, pictures and what they point at stay here until they are sent, also over a new start. */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Point } from '../../shared/director.ts';
import { replyWords, type Quote } from '../../shared/reply.ts';
import { keep, kept, settled, useKept } from '../deck/kept.ts';
import { Act } from '../console/Act.tsx';
import { Key } from '../console/Key.tsx';
import { Icon } from '../deck/icons.tsx';
import { PictureButton } from '../pictures/PictureButton.tsx';
import { PictureRow } from '../pictures/PictureRow.tsx';
import { usePictures } from '../pictures/usePictures.ts';
import { usePutIn } from '../pictures/usePutIn.ts';
import { messageId, type Outgoing } from '../director/outbox.ts';
import { PointAt } from './PointAt.tsx';
import { Quoted } from './Reply.tsx';
import { PointWords } from './TalkList.tsx';

const NAME = 'director';
/** A finger's keyboard has no Shift+Enter: there Enter is a new line. */
const byKeys = () => matchMedia('(pointer: fine)').matches;

interface Props { /** what the address points at */ from?: Point; quote?: Quote; onUnquote: () => void; /** where that which goes with the words is shown */ strip: Element | null; onSend: (one: Outgoing) => void }

export function WritingBox({ from, quote, onUnquote, strip, onSend }: Props) {
  const [words, setWords, sent] = useKept(NAME);
  const pics = usePictures(NAME);
  const [on, setOn] = useState<Point | undefined>(() => from ?? kept<Point | undefined>(`${NAME}.on`, undefined));
  const [choosing, setChoosing] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const point = (next?: Point) => { keep(`${NAME}.on`, next); setOn(next); };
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
  const goesWith = (
    <>
      {quote && <div className="dt-quote-chip"><Icon name="reply" size={16} /><Quoted quote={quote} />
        <Act sign="no" signSize={14} aria-label="Do not reply to it" title="Take it off" onClick={onUnquote} /></div>}
      {on && <div className="dt-point-chip"><Icon name="film" size={16} /><span className="dt-point"><PointWords on={on} /></span>
        <Act sign="no" signSize={14} aria-label="Do not point at it" title="Take it off" onClick={() => point(undefined)} /></div>}
      <PictureRow pics={pics} keys />
    </>
  );
  return (
    <div className="dt-well" {...usePutIn(pics, true)} data-help="Write to the director. Put a picture in by pasting or dropping it. Point at a shot, or at one second of a film.">
      {strip && createPortal(goesWith, strip)}
      <div className="dt-put">
        <Act sign="shotOn" signSize={18} title="Point at a shot or a film" onClick={() => setChoosing(true)} />
        <PictureButton pics={pics} keys />
      </div>
      <textarea ref={field} data-kept value={words} placeholder="Write to the director" aria-label="Write to the director" onChange={(e) => setWords(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && byKeys()) { e.preventDefault(); if (ready) void send(); } }} />
      <Key kind="main" sign="send" signSize={29} className="dt-send" title="Send" aria-label="Send" disabled={!ready} onClick={() => void send()} />
      {choosing && <PointAt onClose={() => setChoosing(false)} onPoint={(next) => { point(next); setChoosing(false); field.current?.focus(); }} />}
    </div>
  );
}
