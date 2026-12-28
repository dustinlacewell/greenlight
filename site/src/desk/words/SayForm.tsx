/**
 * One form for everything they want to say or bring: about what, the words, a picture or a link if they have one, Send.
 * `first`: what they came to give stands on top. Either way it takes both, so that no door is the wrong one.
 */
import { useEffect, useRef, useState } from 'react';
import type { State } from '../../../shared/types.ts';
import { post } from '../../api.ts';
import { settled, useKept } from '../../deck/kept.ts';
import type { Index } from '../../film-index.ts';
import { PictureField } from '../../pictures/PictureField.tsx';
import { usePictures } from '../../pictures/usePictures.ts';
import { PictureBox } from '../../refs/PictureBox.tsx';

export type First = 'words' | 'picture';

export function SayForm({ film, index, start, asked, first }: { film: State; index: Index; start: string; asked: boolean; first: First }) {
  const shows = first === 'picture';
  const [to, setTo] = useState(start);
  const [words, setWords, sent] = useKept(shows ? 'show' : 'say');
  const pics = usePictures(shows ? 'show' : 'say');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  const [done, setDone] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (asked && !shows) field.current?.focus(); }, [asked, shows]);
  useEffect(() => { if (words || pics.any || link) setDone(''); }, [words, pics.any, link]);
  const about = to === 'film' ? 'the whole film' : index.nameOf(to);
  const ready = !!words.trim() || pics.any;

  const send = async () => {
    const said = (await settled(field.current)).trim();
    if (pics.busy) return;
    if (!said && !pics.any) return setWrong(link.trim() ? 'Write a few words: why this?' : 'Write a few words first.');
    setBusy(true);
    setWrong('');
    try {
      if (pics.any) {
        const line = [said, link.trim()].filter(Boolean).join(' ');
        if (shows) await post('reference', { to, line: line.slice(0, 500), pictures: pics.ids });
        else await post('note', { id: to, words: line, pictures: pics.ids });
      } else if (link.trim()) await post('reference', { to, line: said.slice(0, 500), link: link.trim() });
      else await post('note', { id: to, words: said });
      sent(words);
      pics.sent(pics.ids);
      setLink('');
      setDone(`Sent, about ${about}.`);
      // A phone's keyboard would hide the answer.
      field.current?.blur();
    } catch (e) {
      setWrong((e as Error).message);
    }
    setBusy(false);
  };
  const brought = (
    <>
      {shows && <PictureBox pics={pics} />}
      {(!pics.any || link) && <input type="url" data-kept inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Or paste a link" aria-label="A link" />}
    </>
  );
  return (
    <form className="say" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      {shows && brought}
      <label>
        <span>{shows ? 'For' : 'About'}</span>
        <select value={to} onChange={(e) => setTo(e.target.value)}>
          <option value="film">The whole film</option>
          {film.sections.map((s) => (
            <optgroup key={s.id} label={s.name}>
              {s.scenes.flatMap((c) => [
                <option key={c.id} value={c.id}>{c.name}</option>,
                ...c.shots.filter((x) => x.state !== 'dropped').map((x) => <option key={x.id} value={x.id}>{`${c.name}: ${x.name}`}</option>),
              ])}
            </optgroup>
          ))}
        </select>
      </label>
      <div className="say-words">
        <span>{shows ? 'Why this? A few words' : 'Your words'}</span>
        <PictureField pics={pics} alone><textarea ref={field} data-kept aria-label={shows ? 'Why this?' : 'Your words'} rows={shows ? 3 : 5} value={words} onChange={(e) => setWords(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void send(); }} /></PictureField>
      </div>
      {!shows && brought}
      <button className={`say-send${ready ? ' ready' : ''}`} disabled={busy || pics.busy || !ready} title="Send (Ctrl+Enter)">{busy ? 'Sending…' : 'Send'}</button>
      <p className="say-said" role="status">{wrong || done}</p>
    </form>
  );
}
