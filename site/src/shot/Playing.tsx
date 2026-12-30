/** A film that plays where it stands on a page, with the browser's own controls, or with those of the page (`onReel`: the film itself is given to them). One plays at a time. */
import { useRef, useState } from 'react';
import { fileUrl } from '../api.ts';
import { offScreen, onScreen } from './on-screen.ts';
import { fromVideo } from './playback.ts';

/** Without one of its own, all are quiet. */
export const quietOthers = (mine?: EventTarget) => {
  for (const v of document.querySelectorAll<HTMLMediaElement>('video, audio')) if (v !== mine) v.pause();
};

interface Props { file: string; mtime?: number; start?: number; poster: string; className: string; onGone: () => void; onReel?: (film: HTMLVideoElement | null) => void }

export function Playing({ file, mtime, start, poster, className, onGone, onReel }: Props) {
  // The address stays the same while it stands: a film never begins again by itself.
  const [src] = useState(() => `${fileUrl(file, mtime)}${start ? `#t=${start}` : ''}`);
  const begun = useRef(false);
  const [hold] = useState(() => (v: HTMLVideoElement | null) => {
    onReel?.(v);
    if (!v) return offScreen(file);
    onScreen(file, fromVideo(v));
    if (!begun.current) { begun.current = true; void v.play().catch(() => {}); }
  });
  return <video ref={hold} className={className} src={src} poster={poster} controls={!onReel} playsInline preload="auto" onPlay={(e) => quietOthers(e.currentTarget)} onError={onGone} />;
}
