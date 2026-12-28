/**
 * Their own answer, with nothing picked: a field as near as the buttons of the card, and Send once there is a word.
 * What is typed stays on the phone until it has gone.
 */
import { useRef } from 'react';
import { keepField } from './Grades.tsx';
import { settled, useKept } from './kept.ts';
import { PictureField } from '../pictures/PictureField.tsx';
import { usePictures } from '../pictures/usePictures.ts';

export const sayKey = (card: string) => `say:${card}`;

/** `drawn`: a drawing on the card's picture is ready to go: that is an answer without a word. */
export function OwnWords({ card, drawn, onSend }: { card: string; drawn?: boolean; onSend: (words: string) => void }) {
  const [words, setWords, sent] = useKept(sayKey(card));
  const pics = usePictures(sayKey(card));
  const field = useRef<HTMLTextAreaElement>(null);
  const going = useRef(false);
  const send = async () => {
    if (going.current || pics.busy) return;
    going.current = true;
    const whole = await settled(field.current);
    if (whole.trim() || drawn || pics.any) {
      sent(whole);
      onSend(whole.trim());
    } else going.current = false;
  };
  return (
    <div className="own-words">
      <PictureField pics={pics}><textarea ref={field} data-kept rows={1} value={words} placeholder="Or say it your way" aria-label="Or say it your way" enterKeyHint="send"
        onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void send(); } }} /></PictureField>
      {/* The keyboard must not fall before the tap is taken: the button would move from under the thumb. */}
      {(!!words.trim() || drawn || pics.any || pics.busy) && <button className="own-send" disabled={pics.busy} onPointerDown={keepField} onClick={() => void send()}>Send</button>}
    </div>
  );
}
