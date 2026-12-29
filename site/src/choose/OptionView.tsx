/** One option: its number, its picture or film as far as it can be shown here, what the director wrote, and its mark. */
import { useEffect, useRef, useState } from 'react';
import type { Choice, Grade } from '../../shared/types.ts';
import { fileUrl, thumbUrl } from '../api.ts';
import { Grades } from '../deck/Grades.tsx';
import { HeartBar, HeartRow } from '../heart/Heart.tsx';
import { MarkFrame, MarkPicture } from '../markup/MarkFrame.tsx';
import { AwayFilm } from '../shot/AwayFilm.tsx';
import { useShowing } from '../shot/away.ts';
import { playsHere } from '../shot/showing.ts';
import { fromVideo, type Playback } from '../shot/playback.ts';

interface Props {
  option: Choice['options'][number];
  on: boolean;
  wears?: Grade;
  onSelect: () => void;
  onGrade: (grade: Grade) => void;
}

export function OptionView({ option: { n, note, media }, on, wears, onSelect, onGrade }: Props) {
  const playback = useRef<Playback>(undefined);
  const [hold] = useState(() => (p: Playback | undefined) => { playback.current = p; });
  const [video] = useState(() => (v: HTMLVideoElement | null) => hold(v ? fromVideo(v) : undefined));
  const [hear] = useState(() => (a: HTMLAudioElement | null) => hold(a ? fromVideo(a as HTMLVideoElement) : undefined));
  // All stay on the page, so none starts again. The one left behind stops.
  useEffect(() => { if (!on) playback.current?.pause(); }, [on]);
  // The film that plays is the one chosen: a press of play inside any of them chooses it.
  const played = useRef(false);
  const changed = () => {
    const now = !!playback.current && !playback.current.paused();
    if (now && !played.current) {
      onSelect();
      // A press inside YouTube's frame leaves the keys there; taken back, the keys still work.
      if (document.activeElement instanceof HTMLIFrameElement) document.activeElement.blur();
    }
    played.current = now;
  };
  const screen = useShowing()(media);
  return (
    <figure className={`option${on ? ' on' : ''}`}>
      <button className="option-number" aria-pressed={on} aria-label={`Option ${n}`} onClick={onSelect}>{n}</button>
      {screen.how !== 'file' ? <AwayFilm media={media} screen={screen} onPlayback={hold} onChange={changed} />
        : media.kind === 'video' ? <video ref={video} onPlay={onSelect} src={fileUrl(media.path)} controls playsInline preload="metadata" poster={thumbUrl(media.path, media.mtime, 1280)} />
          : media.kind === 'audio' ? <HeartRow file={media.path} main><audio controls ref={hear} onPlay={onSelect} src={fileUrl(media.path)} /></HeartRow>
            : <img className="picture" src={thumbUrl(media.path, media.mtime, 1280)} alt={`Option ${n}`} />}
      {media.kind === 'video' && (playsHere(screen)
        ? <MarkFrame file={media.path} stop={() => { playback.current?.pause(); return playback.current?.time(); }} /> : <HeartBar file={media.path} main />)}
      {media.kind === 'image' && <MarkPicture file={media.path} />}
      <figcaption>
        {note && <p>{note}</p>}
      </figcaption>
      <Grades on={wears} onGrade={onGrade} label={`Verdict on option ${n}`} />
    </figure>
  );
}
