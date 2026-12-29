/**
 * One draft at full size. It is there before it is due, unseen, and says when it can be seen. A film runs while it
 * stands, without its sound; where films can't be had (from outside, a broken file) its still stands for it.
 */
import { useEffect, useRef, useState } from 'react';
import type { PlayDraft } from '../../../server/read/play.ts';
import { fileUrl, thumbUrl } from '../../api.ts';
import { production } from '../../production.ts';
import { fills } from './timing.ts';

interface Props { draft: PlayDraft; on: boolean; due: boolean; runs: boolean; still: boolean; place: number; onReady: (path: string, is: boolean) => void; onLost: (path: string) => void }

/** The small pictures the server keeps: one for a phone, one for a desk. */
const large = () => (window.innerWidth < 800 ? 780 : 1280);
const WIDEST = 1920;
const SOON_MS = 600;

async function come(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

function Still({ draft, on, place, onReady, onLost }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ratio, setRatio] = useState(place);
  const { path, mtime, cell, film } = draft;
  useEffect(() => {
    let gone = false;
    let sharp = false;
    const draw = (img: HTMLImageElement) => {
      const to = canvas.current;
      if (gone || !to) return;
      const from = cell ?? { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
      const small = Math.min(1, WIDEST / from.w);
      [to.width, to.height] = [Math.round(from.w * small), Math.round(from.h * small)];
      to.getContext('2d')!.drawImage(img, from.x, from.y, from.w, from.h, 0, 0, to.width, to.height);
      setRatio(from.w / from.h);
      onReady(path, true);
    };
    const whole = !film;
    come(whole ? fileUrl(path, mtime) : thumbUrl(path, mtime, large()))
      .then((img) => { sharp = true; draw(img); }, () => { if (!gone) onLost(path); });
    // The large still of a film is made at its first showing: until then the small one from the strip stands.
    const clock = film ? setTimeout(() => { void come(thumbUrl(path, mtime, 160)).then((img) => { if (!sharp) draw(img); }, () => undefined); }, SOON_MS) : undefined;
    return () => { gone = true; clearTimeout(clock); onReady(path, false); };
  }, [path, mtime, cell, film, onReady, onLost]);
  return <canvas ref={canvas} className={`${on ? 'on' : ''}${fills(ratio, place) ? '' : ' whole'}`} />;
}

/** Longer than this nobody waits for a film: its still comes. */
const PATIENCE_MS = 5000;

function Running(props: Props) {
  const { draft, on, due, runs, place, onReady } = props;
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const [ratio, setRatio] = useState(place);
  const [here, setHere] = useState(false);
  useEffect(() => {
    if (on && runs && here) void video.current?.play().catch(() => undefined);
    else video.current?.pause();
  }, [on, runs, here]);
  useEffect(() => {
    if (!due || here) return;
    const clock = setTimeout(() => setFailed(true), PATIENCE_MS);
    return () => clearTimeout(clock);
  }, [due, here]);
  useEffect(() => () => onReady(draft.path, false), [draft.path, onReady]);
  if (failed) return <Still {...props} />;
  return (
    <video ref={video} src={fileUrl(draft.path, draft.mtime)} muted playsInline loop preload="auto" className={`${on ? 'on' : ''}${fills(ratio, place) ? '' : ' whole'}`}
      onLoadedMetadata={(e) => {
        const film = e.currentTarget;
        setRatio(film.videoWidth / film.videoHeight);
        // From where its small picture is taken: a film's first second is often black.
        film.currentTime = draft.said.find((s) => s.second !== undefined)?.second ?? film.duration / 3;
      }}
      onSeeked={() => { if (!here) { setHere(true); onReady(draft.path, true); } }}
      onError={() => setFailed(true)} />
  );
}

export const Frame = (props: Props) => (props.draft.film && !props.still && !production.away ? <Running {...props} /> : <Still {...props} />);
