/**
 * The field under a comment or a post. Its head says what is being answered, with the small picture; the words, the
 * pictures and the second of the film go there and nowhere else.
 */
import { useEffect, useRef, useState } from 'react';
import type { Said, Thread } from '../../shared/threads.ts';
import { post } from '../api.ts';
import { keep, kept, useKept } from '../deck/kept.ts';
import { PictureField } from '../pictures/PictureField.tsx';
import { usePictures } from '../pictures/usePictures.ts';
import { secondOn } from '../shot/on-screen.ts';
import { kindOfPath } from '../shot/kind.ts';
import { nameOfFile } from '../things/file-facts.ts';
import { useHere } from '../things/here.tsx';
import { length } from '../ui/format.ts';
import { AnswerTo } from './AnswerTo.tsx';
import { nameOfWho } from './names.ts';
import { letterOf } from './send.ts';

export const draftOf = (thread: Thread, to: Said): string => `reply:${thread.id}:${to.id}`;

export function AnswerBox({ thread, to, onClose }: { thread: Thread; to: Said; onClose: () => void }) {
  const { index, steering } = useHere();
  const name = draftOf(thread, to);
  const [words, setWords, sent] = useKept(name);
  const pics = usePictures(name);
  const [second, setSecond] = useState<number | undefined>(() => kept(`second:${name}`, undefined));
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { field.current?.focus({ preventScroll: true }); field.current?.closest('form')?.scrollIntoView({ block: 'nearest' }); }, []);

  const film = thread.file && kindOfPath(thread.file) !== 'image' ? thread.file : undefined;
  const pin = (to?: number) => { keep(`second:${name}`, to); setSecond(to); };
  const ready = !!words.trim() || pics.any;
  const send = async () => {
    if (!ready || busy || pics.busy) return;
    setBusy(true);
    try {
      const { door, body } = letterOf(thread, to, { words, second, pictures: pics.ids });
      await post(door, body);
      sent(words);
      pics.sent(pics.ids);
      pin(undefined);
      steering.say(`Your reply to ${nameOfWho(to.who) === 'You' ? 'yourself' : nameOfWho(to.who).replace(/^The/, 'the')} is written.`);
      onClose();
    } catch (e) {
      steering.fail(`${(e as Error).message}. Your words are still here.`);
    }
    setBusy(false);
  };
  const about = to.words || (thread.file ? nameOfFile(thread.file, index) : 'a picture');
  const now = film ? secondOn(film) : undefined;
  return (
    <form className="th-box" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <AnswerTo lead={`Reply to ${nameOfWho(to.who) === 'You' ? 'your own words' : nameOfWho(to.who).replace(/^The/, 'the')}`} name={about} picture={thread.file ?? to.pictures?.[0]} onClose={onClose} />
      <PictureField pics={pics}>
        <textarea ref={field} data-kept rows={2} value={words} placeholder="Write a reply" aria-label="Write a reply"
          onChange={(e) => { if (!words && second === undefined) pin(secondOn(film)); setWords(e.target.value); }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
            if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.shiftKey) return;
            e.preventDefault();
            void send();
          }} />
      </PictureField>
      <div className="th-box-foot">
        {second !== undefined ? <button type="button" className="th-pin" title="Not about this second" onClick={() => pin(undefined)}>At {length(Math.floor(second))} ×</button>
          : film && now !== undefined ? <button type="button" className="th-pin off" title="Your reply will lead to this second of the film" onClick={() => pin(secondOn(film))}>Pin to where the film stands</button> : <span />}
        <button className="primary" disabled={!ready || busy || pics.busy}>Send</button>
      </div>
    </form>
  );
}
