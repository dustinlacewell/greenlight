/**
 * Their word, open again: a field at the head of the screen, clear of the keyboard. "Done" puts the whole of it where
 * it stood. What is added and not done stays on the phone; nothing is sent by leaving.
 */
import { useRef, useState } from 'react';
import type { Again } from '../../shared/types.ts';
import { box, newId } from './box.ts';
import { PictureField } from '../pictures/PictureField.tsx';
import { usePictures } from '../pictures/usePictures.ts';
import { closeWord, useOpenWord } from './goOn.ts';
import { keep, kept, settled } from './kept.ts';

function Sheet({ word }: { word: Again }) {
  const name = `again:${word.when}:${word.key}:${word.said}`;
  const [draft, setDraft] = useState(() => kept(name, word.said));
  const pics = usePictures(name);
  const type = (words: string) => {
    keep(name, words);
    setDraft(words);
  };
  const field = useRef<HTMLTextAreaElement>(null);
  const done = async () => {
    if (pics.busy) return;
    const said = (await settled(field.current)).trim();
    // Words that went half are whole now, also with nothing added.
    const pictures = pics.take();
    if (pictures || (said && (said !== word.said || word.writing))) {
      box.put({ id: newId(), at: Date.now(), card: `finish:${word.when}`, title: '', words: said, pictures, kind: 'finish', ref: word });
    }
    keep(name, '');
    closeWord();
  };
  return (
    <div className="goon" role="dialog" aria-label="Your words" data-hold onClick={(e) => { if (e.target === e.currentTarget) closeWord(); }}>
      <div>
        <header>
          <button onClick={closeWord}>Close</button>
          <b>Your words</b>
          <button className="deed" disabled={pics.busy} onClick={() => void done()}>Done</button>
        </header>
        <PictureField pics={pics}><textarea ref={field} data-kept value={draft} aria-label="Your words" enterKeyHint="done"
          onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} /></PictureField>
      </div>
    </div>
  );
}

export function GoOn() {
  const word = useOpenWord();
  return word ? <Sheet key={`${word.when}:${word.key}:${word.said}`} word={word} /> : null;
}
