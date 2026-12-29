/**
 * The files themselves, on two video elements: one is seen, the other holds the next one, loaded. The one in front
 * keeps its last picture until the next one runs, so nothing flickers. Both are made and unlocked inside the tap that
 * opens the page, and are never made anew.
 */
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { fileUrl } from '../api.ts';
import { Icon } from '../deck/icons.tsx';
import type { FilmsProps } from './films.ts';

export function HomeFilms({ clips, at, onEnd, onBlocked, ref }: FilmsProps) {
  const videos = [useRef<HTMLVideoElement>(null), useRef<HTMLVideoElement>(null)];
  /** which element is to run, and which is seen */
  const front = useRef(0);
  const [seen, setSeen] = useState(0);
  const shown = useRef(seen);
  shown.current = seen;
  const [paused, setPaused] = useState(false);
  const now = useRef(at);
  now.current = at;

  const element = (i: number) => videos[i].current!;
  /** the second the clip in front begins at */
  const begins = () => clips[now.current]?.part?.from ?? 0;
  const load = (v: HTMLVideoElement, clip: number) => {
    const media = clips[clip]?.media;
    if (!media || v.dataset.clip === media.path) return;
    v.dataset.clip = media.path;
    v.src = fileUrl(media.path, media.mtime);
    v.load();
  };
  const run = (v: HTMLVideoElement) => {
    const mine = now.current;
    v.play().then(() => onBlocked(false), (e: Error) => {
      if (mine !== now.current || e.name === 'AbortError') return;
      if (e.name !== 'NotAllowedError') return onEnd(mine);
      setSeen(front.current);
      onBlocked(true);
    });
  };
  /** Brings the clip to the front: from the element that holds it, else from the one behind. */
  useLayoutEffect(() => {
    const media = clips[at]?.media;
    if (!media) return videos.forEach((v) => v.current?.pause());
    // Never a new file into the one that is seen: it would go black before the other has a picture.
    const s = shown.current;
    const holds = (i: number) => element(i).dataset.clip === media.path;
    const to = holds(s) ? s : holds(1 - s) || element(s).dataset.clip ? 1 - s : s;
    front.current = to;
    load(element(to), at);
    // The next one is loaded into the other at once on the first: a load inside the tap unlocks it.
    if (!element(1 - to).dataset.clip) load(element(1 - to), at + 1);
    element(1 - to).pause();
    if (element(to).currentTime !== begins()) element(to).currentTime = begins();
    setPaused(false);
    run(element(to));
  }, [at]);
  // Only when the new one is seen does the one behind take the next: before that it still shows its last picture.
  useEffect(() => {
    if (seen === front.current) load(element(1 - seen), now.current + 1);
  }, [seen]);
  // A clip that was trimmed ends before its file does.
  useEffect(() => {
    const end = clips[at]?.part?.to;
    if (end === undefined) return;
    let frame = requestAnimationFrame(function look() {
      if (element(front.current).currentTime >= end) onEnd(at);
      else frame = requestAnimationFrame(look);
    });
    return () => cancelAnimationFrame(frame);
  }, [at]);
  // Gone from the page, they are silent.
  useEffect(() => () => videos.forEach((v) => v.current?.pause()), []);

  useImperativeHandle(ref, () => ({
    seconds: () => element(front.current).currentTime - begins(),
    restart: () => { element(front.current).currentTime = begins(); run(element(front.current)); },
    resume: () => run(element(front.current)),
  }));
  const toggle = () => {
    const v = element(front.current);
    if (v.paused) run(v);
    else v.pause();
  };

  return (
    <div className="home-films" onClick={toggle}>
      {videos.map((v, i) => (
        <video key={i} ref={v} className={i === seen ? 'seen' : ''} playsInline preload="auto"
          onPlaying={() => {
            if (i !== front.current) return;
            setSeen(i);
            setPaused(false);
            onBlocked(false);
          }}
          onPause={(e) => { if (i === front.current && !e.currentTarget.ended) setPaused(true); }}
          onEnded={() => { if (i === front.current) onEnd(now.current); }}
          onError={() => { if (i === front.current) onEnd(now.current); }} />
      ))}
      {paused && <span className="play"><Icon name="play" size={30} /></span>}
    </div>
  );
}
