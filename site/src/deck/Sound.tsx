/** A sound: its wave across the width, one large button, where it is and how long. */
import { useState } from 'react';
import type { Media, Wave } from '../../shared/types.ts';
import { fileUrl } from '../api.ts';
import { Heart } from '../heart/Heart.tsx';
import { fromVideo, type Playback } from '../shot/playback.ts';
import { length } from '../ui/format.ts';
import { Icon } from './icons.tsx';
import { useFacts } from './useFacts.ts';

/** `start`: begin at this second, and play at once. */
interface Props { media: Media; height?: number; start?: number; onPlayback?: (p?: Playback) => void }

export function Sound({ media, height, start, onPlayback }: Props) {
  const wave = useFacts<Wave>('wave', media.path);
  const [sound, setSound] = useState<Playback>();
  const [take] = useState(() => (a: HTMLAudioElement | null) => {
    const own = a ? fromVideo(a) : undefined;
    setSound(own);
    onPlayback?.(own);
    if (start !== undefined) own?.play();
  });
  const [at, setAt] = useState(0);
  const [on, setOn] = useState(false);
  const seconds = wave?.seconds ?? 0;
  const toggle = () => { if (sound?.paused()) sound.play(); else sound?.pause(); };
  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    if (seconds) sound?.seek(((e.clientX - box.left) / box.width) * seconds);
  };
  return (
    <div className="sound" style={{ height: height || undefined }}>
      <audio ref={take} src={`${fileUrl(media.path, media.mtime)}${start ? `#t=${start}` : ''}`} preload="none" onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
        onPlay={() => setOn(true)} onPause={() => setOn(false)} />
      <div className="wave" onClick={seek}>
        {(wave?.bars ?? Array<number>(64).fill(0.1)).map((h, i, all) => (
          <b key={i} className={seconds && i / all.length < at / seconds ? 'seen' : ''} style={{ height: `${Math.max(4, h * 100)}%` }} />
        ))}
      </div>
      <div className="playrow">
        <button onClick={toggle} aria-label={on ? 'Pause' : 'Play'}><Icon name={on ? 'pause' : 'play'} size={40} /></button>
        <span>{length(Math.floor(at))}{seconds > 0 && ` / ${length(Math.round(seconds))}`}</span>
        <Heart file={media.path} main />
      </div>
    </div>
  );
}
