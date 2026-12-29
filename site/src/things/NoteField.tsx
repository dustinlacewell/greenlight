/**
 * A note on a thing, and beside it a deed where the thing has one: the words may go with the
 * deed, or alone. On a file it takes the second the film stood at when the first letter was typed; that can be taken off.
 */
import { useState } from 'react';
import { post } from '../api.ts';
import { keep, kept, useKept } from '../deck/kept.ts';
import type { Mark } from '../film/FilmView.tsx';
import { sendDrawnNote, useDrawnOn } from '../markup/withCard.ts';
import { PictureField } from '../pictures/PictureField.tsx';
import { usePictures } from '../pictures/usePictures.ts';
import type { Playback } from '../shot/playback.ts';
import { length } from '../ui/format.ts';
import { useHere } from './here.tsx';
import { WrittenTo } from './WrittenTo.tsx';

/** `within`: the place of the one still that is open, sent where they chose no point of their own. */
interface Props { thing: string; file?: string; /** the several files it is on, where it is not one */ files?: string[]; playback?: Playback; mark?: Mark; within?: Mark; onUnmark?: () => void;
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

/** The very start of a film is no moment they chose. */
const chosen = (second?: number) => (second !== undefined && second > 0.4 ? second : undefined);

export function NoteField({ thing, file, files, playback, mark, within, onUnmark, draft, called, says, ask, deed }: Props) {
  const { steering } = useHere();
  const about = draft ?? file ?? thing;
  const [words, setWords, sent] = useKept(`note:${about}`);
  const pics = usePictures(`note:${about}`);
  const [second, setSecond] = useState<number | undefined>(() => kept(`second:${about}`, undefined));
  const [busy, setBusy] = useState(false);
  // A drawing on this picture goes with the words; a point they set is a note of its own.
  const drawn = useDrawnOn(file && mark?.x === undefined && !within ? [file] : []) > 0;
  const at = (next?: number) => { keep(`second:${about}`, next); setSecond(next); };
  const type = (next: string) => {
    if (!words && next) at(chosen(playback?.time()));
    if (!next) at(undefined);
    setWords(next);
  };
  const ready = !!words.trim() || drawn || pics.any;
  const send = async () => {
    if (!ready || busy) return;
    if (drawn) {
      sendDrawnNote(file!, words, thing, steering, pics.take());
      return sent(words);
    }
    setBusy(true);
    try {
      await post('note', { id: thing, words: says ? says(words.trim()) : words, file, files, pictures: pics.ids, second, x: (mark ?? within)?.x, y: (mark ?? within)?.y, named: !!file });
      sent(words);
      pics.sent(pics.ids);
      at(undefined);
      onUnmark?.();
      steering.say('Written. The director will read it.');
    } catch (e) {
      steering.say((e as Error).message);
    }
    setBusy(false);
  };
  const both = !!(deed || says);
  const empty = ask ?? (both ? 'Say something' : 'Write a note on this');
  const pinned = mark?.x !== undefined ? 'With a point on the picture' : second !== undefined ? `At ${length(Math.floor(second))}` : undefined;
  return (
    <form className={`opened-note${both ? ' with-deed' : ''}`} onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <WrittenTo thing={thing} file={file ?? files?.[0]} called={called} />
      {pinned && <p>{pinned}<button type="button" onClick={() => { at(undefined); onUnmark?.(); }}>Remove</button></p>}
      <PictureField pics={pics}><textarea data-kept rows={2} value={words} placeholder={empty} aria-label={ask ?? (both ? 'Say something' : 'A note on this')} onChange={(e) => type(e.target.value)}
        enterKeyHint={both ? 'send' : undefined} onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing || !(both ? !e.shiftKey : e.ctrlKey || e.metaKey)) return;
          e.preventDefault();
          void send();
        }} /></PictureField>
      <button className="primary" disabled={!ready || busy || pics.busy}>Send</button>
      {deed && <button type="button" className="note-deed" disabled={busy || pics.busy} onClick={() => { deed.act(words.trim(), pics.take()); sent(words); at(undefined); }}>{deed.name}</button>}
    </form>
  );
}
