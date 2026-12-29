import { useState } from 'react';
import { post } from '../api.ts';
import { useKept } from '../deck/kept.ts';
import { PictureField } from '../pictures/PictureField.tsx';
import { usePictures } from '../pictures/usePictures.ts';
import type { Steering } from '../steering.ts';
import { length } from '../ui/format.ts';
import { WrittenTo } from '../things/WrittenTo.tsx';
import type { Mark } from './FilmView.tsx';

interface Props { thing: string; name: string; mark?: Mark; clearMark: () => void; steering: Steering }

/** A note on a shot, a scene or the film; with a second and a point where one was set on the picture. */
export function NoteBox({ thing, name, mark, clearMark, steering }: Props) {
  const [words, setWords, sent] = useKept(`note:${thing}`);
  const pics = usePictures(`note:${thing}`);
  const ready = !!words.trim() || pics.any;
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (!ready || busy || pics.busy) return;
    setBusy(true);
    try {
      const { typed: _, ...point } = mark ?? {};
      await post('note', { id: thing, words, pictures: pics.ids, ...point });
      sent(words);
      pics.sent(pics.ids);
      clearMark();
      steering.say('Written. The director will read it.');
    } catch (e) {
      steering.say((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <form className="notebox" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <WrittenTo thing={thing} file={mark?.file} />
      {mark && (mark.x !== undefined || mark.second !== undefined) && (
        <p className="marked">
          {mark.x !== undefined ? 'With a point on the picture' : 'About the film'}
          {mark.second !== undefined && ` at ${mark.typed ? length(mark.second) : `${mark.second.toFixed(1)} s`}`}.
          <button type="button" onClick={clearMark}>Remove</button>
        </p>
      )}
      <PictureField pics={pics}><textarea aria-label={`Write about ${name}`} data-kept rows={2} value={words} placeholder={`A note on ${name}`} onChange={(e) => setWords(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void send(); }} /></PictureField>
      <button className="primary" disabled={!ready || busy || pics.busy}>Write note</button>
    </form>
  );
}
