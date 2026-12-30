/** The file itself, from this machine. A click on the picture sets a point for a note; notes show as small marks. */
import { useState } from 'react';
import type { Entry, Media } from '../../shared/types.ts';
import { fileUrl, thumbUrl } from '../api.ts';
import type { Mark } from '../film/view.ts';
import { Icon } from '../deck/icons.tsx';
import { HeartRow } from '../heart/Heart.tsx';
import { open } from '../things/open.ts';
import { fileThing } from '../things/thing.ts';
import { offScreen, onScreen } from './on-screen.ts';
import { fromVideo, type Playback } from './playback.ts';

export const narrow = () => window.matchMedia('(max-width: 799px)').matches;

interface Props {
  media: Media;
  notes: Entry[];
  mark?: Mark;
  onMark?: (m?: Mark) => void;
  playback?: Playback;
  onPlayback: (p: Playback | undefined) => void;
  start?: number;
  /** it stands at that second and waits */
  still?: boolean;
}

export function LocalStage({ media, notes, mark, onMark, playback, onPlayback, start, still }: Props) {
  // The address stays the same while the file is on screen: a film never starts again by itself.
  const [src] = useState(() => `${fileUrl(media.path)}${start ? `#t=${start}` : ''}`);
  // One function for the life of the stage, so that the film is taken up once.
  const [hold] = useState(() => (v: HTMLVideoElement | null) => {
    const film = v ? fromVideo(v) : undefined;
    onPlayback(film);
    if (start !== undefined && !still) film?.play();
    if (film) onScreen(media.path, film); else offScreen(media.path);
  });
  const point = (e: React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.parentElement!.getBoundingClientRect();
    playback?.pause();
    onMark!({ file: media.path, x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, second: playback?.time() });
  };
  const pins = notes.filter((n) => n.note?.file === media.path && n.note.x !== undefined);
  const [gone, setGone] = useState(false);
  if (gone) return <div className="stage gone"><p>This {media.kind === 'video' ? 'film' : 'picture'} could not be opened here.</p></div>;
  return (
    <div className={`stage ${media.kind}`}>
      {media.kind === 'audio' ? <HeartRow file={media.path} main><audio controls src={src} preload="metadata" /></HeartRow> : (
        <div className="frame">
          {media.kind === 'video'
            ? <video ref={hold} onError={() => setGone(true)} src={src} controls playsInline preload="metadata" poster={thumbUrl(media.path, media.mtime, 1280)} />
            : <img onError={() => setGone(true)} src={narrow() ? thumbUrl(media.path, media.mtime, 1280) : src} alt={media.path} />}
          {onMark && <button className="pointer" aria-label="Set a point for a note" title="Click the picture to hang a note there" onClick={point} />}
          {mark?.file === media.path && mark.x !== undefined && <i className="pin new" style={{ left: `${mark.x * 100}%`, top: `${mark.y! * 100}%` }} />}
          {pins.map((n) => (
            <button key={n.id} className="pin" style={{ left: `${n.note!.x! * 100}%`, top: `${n.note!.y! * 100}%` }}
              title={n.body} onClick={() => { if (n.note!.second !== undefined) playback?.seek(n.note!.second); }} />
          ))}
        </div>
      )}
      <div className="stage-tools">
        {media.kind === 'image' && <button title="Open large (F)" aria-label="Open large" onClick={() => open(fileThing(media.path))}><Icon name="full" size={18} /></button>}
      </div>
    </div>
  );
}
