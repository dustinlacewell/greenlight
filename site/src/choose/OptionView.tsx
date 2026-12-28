/** One option: its number, its picture or film, what the director wrote, and its mark. */
import { useEffect, useRef, useState } from 'react';
import type { Choice, Grade } from '../../shared/types.ts';
import { fileUrl, thumbUrl } from '../api.ts';
import { Grades } from '../deck/Grades.tsx';
import { HeartRow } from '../heart/Heart.tsx';
import { MarkFrame, MarkPicture } from '../markup/MarkFrame.tsx';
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
  return (
    <figure className={`option${on ? ' on' : ''}`}>
      <button className="option-number" aria-pressed={on} aria-label={`Option ${n}`} onClick={onSelect}>{n}</button>
      {media.kind === 'video' ? <video ref={video} onPlay={onSelect} src={fileUrl(media.path)} controls playsInline preload="metadata" poster={thumbUrl(media.path, media.mtime, 1280)} />
          : media.kind === 'audio' ? <HeartRow file={media.path} main><audio controls ref={hear} onPlay={onSelect} src={fileUrl(media.path)} /></HeartRow>
            : <img className="picture" src={thumbUrl(media.path, media.mtime, 1280)} alt={`Option ${n}`} />}
      {media.kind === 'video' && <MarkFrame file={media.path} stop={() => { playback.current?.pause(); return playback.current?.time(); }} />}
      {media.kind === 'image' && <MarkPicture file={media.path} />}
      <figcaption>
        {note && <p>{note}</p>}
      </figcaption>
      <Grades on={wears} onGrade={onGrade} label={`Verdict on option ${n}`} />
    </figure>
  );
}
