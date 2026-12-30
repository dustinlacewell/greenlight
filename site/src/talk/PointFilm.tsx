/** One film of a shot, with its keys, to find the second a message points at. */
import { useRef, useState } from 'react';
import { Deck } from '../console/film/Deck.tsx';
import { toggle } from '../console/film/reel.ts';

export function PointFilm({ src, onSecond }: { src: string; onSecond: (second: number) => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const [reel, setReel] = useState<HTMLVideoElement | null>(null);
  return (
    <div className="film-stage" ref={stage}>
      <video ref={setReel} src={src} playsInline preload="metadata" onClick={(e) => toggle(e.currentTarget)} onTimeUpdate={(e) => onSecond(e.currentTarget.currentTime)} onSeeking={(e) => onSecond(e.currentTarget.currentTime)} />
      <Deck of={reel} stage={stage} />
    </div>
  );
}
