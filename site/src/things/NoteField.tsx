/** A note on a thing, and beside it a deed where the thing has one: the words may go with the deed, or alone. */
import { useState } from 'react';
import { post } from '../api.ts';
import { useKept } from '../deck/kept.ts';
import { sendDrawnNote, useDrawnOn } from '../markup/withCard.ts';
import { PictureField } from '../pictures/PictureField.tsx';
import { usePictures } from '../pictures/usePictures.ts';
import { useHere } from './here.tsx';
import { WrittenTo } from './WrittenTo.tsx';

interface Props { thing: string; file?: string; /** the several files it is on, where it is not one */ files?: string[];
  /** the name its unsent words are kept under, where that is not the thing's */
  draft?: string;
  /** what the words are on, where that is not the thing itself */
  called?: string;
  /** the note as it is written, from the words */
  says?: (words: string) => string;
  /** what stands in the empty field, where that is more than "Say something" */
  ask?: string;
  /** What can be done with the thing, with the words or without. It is never done by Enter. */
  deed?: { name: string; act: (words: string, pictures?: string[]) => void };
}

export function NoteField({ thing, file, files, draft, called, says, ask, deed }: Props) {
  const { steering } = useHere();
  const about = draft ?? file ?? thing;
  const [words, setWords, sent] = useKept(`note:${about}`);
  const pics = usePictures(`note:${about}`);
  const [busy, setBusy] = useState(false);
  // A drawing on this picture goes with the words.
  const drawn = useDrawnOn(file ? [file] : []) > 0;
  const ready = !!words.trim() || drawn || pics.any;
  const send = async () => {
    if (!ready || busy) return;
    if (drawn) {
      sendDrawnNote(file!, words, thing, steering, pics.take());
      return sent(words);
    }
    setBusy(true);
    try {
      await post('note', { id: thing, words: says ? says(words.trim()) : words, file, files, pictures: pics.ids, named: !!file });
      sent(words);
      pics.sent(pics.ids);
      steering.say('Written. The director will read it.');
    } catch (e) {
      steering.fail((e as Error).message);
    }
    setBusy(false);
  };
  const both = !!(deed || says);
  const empty = ask ?? (both ? 'Say something' : 'Write a note on this');
  return (
    <form className={`opened-note${both ? ' with-deed' : ''}`} onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <WrittenTo thing={thing} file={file ?? files?.[0]} called={called} />
      <PictureField pics={pics}><textarea data-kept rows={2} value={words} placeholder={empty} aria-label={ask ?? (both ? 'Say something' : 'A note on this')} onChange={(e) => setWords(e.target.value)}
        enterKeyHint={both ? 'send' : undefined} onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing || !(both ? !e.shiftKey : e.ctrlKey || e.metaKey)) return;
          e.preventDefault();
          void send();
        }} /></PictureField>
      <button className="primary" disabled={!ready || busy || pics.busy}>Send</button>
      {deed && <button type="button" className="note-deed" disabled={busy || pics.busy} onClick={() => { deed.act(words.trim(), pics.take()); sent(words); }}>{deed.name}</button>}
    </form>
  );
}
