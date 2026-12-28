/** Under the options: one field for a word on all of them, and "Done". Once sent: what went, and Undo while it can. */
import { PictureField } from '../pictures/PictureField.tsx';
import type { Pictures } from '../pictures/usePictures.ts';

interface Props {
  of: number;
  words: string;
  pics: Pictures;
  /** "2 of 3 marked" */
  count: string;
  /** there is a mark or a word */
  ready: boolean;
  full: boolean;
  sent: boolean;
  /** set while nothing is written yet */
  onUndo?: () => void;
  onWords: (words: string) => void;
  onDone: () => void;
}

export function SendBar({ of, words, pics, count, ready, full, sent, onUndo, onWords, onDone }: Props) {
  return (
    <form className="sendbar" onSubmit={(e) => { e.preventDefault(); if (ready && !sent) onDone(); }}>
      <PictureField pics={pics}><textarea data-kept rows={2} value={words} onChange={(e) => onWords(e.target.value)} aria-label={`Or say it your way, on all ${of}`} placeholder="Or say it your way" /></PictureField>
      {sent ? <p role="status">✓ {count.startsWith('0 ') ? 'Sent in your words' : `Sent · ${count}`}{onUndo && <button type="button" onClick={onUndo}>Undo</button>}</p>
        : <button className={`done${full ? ' full' : ''}`} disabled={!ready || pics.busy}>{count.startsWith('0 ') ? 'Send' : 'Done'}<small>{count}</small></button>}
    </form>
  );
}
