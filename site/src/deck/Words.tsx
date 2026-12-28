/**
 * After a tap: the thing by its picture and name, the answer as a chip, and under the thumb a few ready reasons. One
 * tap on a reason says why and goes on; "Done" goes on without, and reads "Send" once there are words. The keyboard
 * stays down until the field is touched.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { FilmInfo, Grade } from '../../shared/types.ts';
import { box, UNDO_MS } from './box.ts';
import { keep, kept, settled } from './kept.ts';
import { Icon, type IconName } from './icons.tsx';
import { AFTER, givePictures, picturesOf, takePictures } from '../pictures/lists.ts';
import { PictureField } from '../pictures/PictureField.tsx';
import { usePictures } from '../pictures/usePictures.ts';
import { useFacts } from './useFacts.ts';
import { reasons, reasonWords, type Subject } from './why.ts';

/** `grade`: where the answer is a verdict, for its colour; `about`: what was answered, where ready reasons fit it; `film`: its path, to know whether it has sound. */
export interface Given { id: string; chip: string; icon: IconName; grade?: Grade; picture?: string; hint: string; name: string; about?: Subject & { film?: string } }

/** Where words that wait for the next tap on a thing are kept. */
export const asideKey = (name: string) => `after:${name}`;

interface Props {
  given: Given;
  field: RefObject<HTMLTextAreaElement | null>;
  onDone: (words: string, pictures?: string[]) => void;
  onUndo: () => void;
}

export function Words({ given, field, onDone, onUndo }: Props) {
  // What is typed is held in the outbox. "Undo" leaves it aside, and the next tap on the same thing finds it again.
  const aside = asideKey(given.name);
  const [words, setWords] = useState(() => kept(aside, ''));
  const under = AFTER + given.id;
  const pics = usePictures(under);
  const finish = async (whole?: string) => {
    const typed = await settled(field.current);
    onDone(whole ?? typed, takePictures(under));
  };
  const undo = () => {
    keep(aside, words);
    givePictures(aside, takePictures(under));
    onUndo();
  };
  // Once they type, everything stands above the keyboard and stays there: nothing may move under a thumb.
  const [typing, setTyping] = useState(false);
  const info = useFacts<FilmInfo>('film', given.about?.film);
  // Left in any way, Undo's time begins.
  useEffect(() => {
    keep(aside, '');
    givePictures(under, takePictures(aside));
    if (words) box.say(given.id, given.name, words, picturesOf(under));
    return () => {
      takePictures(under);
      box.rest();
      setTimeout(() => box.release(given.id), UNDO_MS);
    };
  }, [given.id]);
  // A picture that comes or goes changes the answer as a word does.
  const had = useRef(pics.ids);
  useEffect(() => {
    if (had.current === pics.ids) return;
    had.current = pics.ids;
    box.say(given.id, given.name, words, pics.ids);
  }, [pics.ids]);
  const held = box.held()?.id === given.id;
  const ready = given.about ? reasons({ ...given.about, sounding: info?.sound }) : [];
  return (
    <div className={`after${typing ? ' typing' : ''}`} data-hold>
      {given.picture && <img className="picture" src={given.picture} alt="" />}
      <div className="given">
        <b>{given.name}</b>
        <p className={given.grade ? `chip v-${given.grade}` : 'chip'}><Icon name={given.icon} size={20} />{given.chip}</p>
      </div>
      <div className="thumbside">
        {ready.length > 0 && !typing && (
          <div className="why" role="group" aria-label="Why, in one tap">
            <p>Why? One tap, or none.</p>
            {ready.map((r) => <button key={r} className="btn" onClick={() => void finish(reasonWords(r, words))}>{r}</button>)}
          </div>
        )}
        <div className="say-row">
          <PictureField pics={pics}><textarea ref={field} value={words} rows={1} placeholder={typing ? given.hint : ready.length ? 'Or type it' : 'Words, if you like'} aria-label="Your words" enterKeyHint="done" data-kept
            onFocus={() => setTyping(true)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
            onChange={(e) => { setWords(e.target.value); box.say(given.id, given.name, e.target.value, pics.ids); }} /></PictureField>
          <button className={`btn done${words.trim() || pics.any ? ' deed' : ''}`} disabled={pics.busy} onClick={() => void finish()}>{words.trim() || pics.any ? 'Send' : 'Done'}</button>
        </div>
        <div className="under">
          {held ? <button className="btn" onClick={undo}>Undo</button> : <span>Sent</span>}
        </div>
      </div>
    </div>
  );
}
