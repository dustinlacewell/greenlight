/**
 * The film playing, large, at the top: the file itself, or, outside the house, YouTube's player (AwayBox.tsx). Turned
 * sideways, the same element fills the screen with the marks beside it: the player is never made anew.
 */
import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { flushSync } from 'react-dom';
import type { Media } from '../../shared/types.ts';
import { fileUrl } from '../api.ts';
import { Heart, HeartBar } from '../heart/Heart.tsx';
import { MarkFrame, MarkInRail } from '../markup/MarkFrame.tsx';
import { useShowing } from '../shot/away.ts';
import { playsHere } from '../shot/showing.ts';
import { base } from '../ui/format.ts';
import { AwayBox, type AwayHandle } from './AwayBox.tsx';
import { Rail, type Wide } from './Rail.tsx';
import { ask } from './theatre.ts';
import { useTheatre } from './useTheatre.ts';

export interface ScreenHandle { el: HTMLDivElement | null; play: (second: number) => void; stop: () => number | undefined }

/** `wide`: this film can fill the screen, with these marks beside it. `warm`: its pictures have come, so its player may be made ready. */
interface Props { media: Media; second?: number; warm?: boolean; wide?: Wide; ref?: Ref<ScreenHandle> }

export function Screen({ media, second, warm, wide, ref }: Props) {
  const how = useShowing()(media);
  const away = useRef<AwayHandle>(null);
  const el = useRef<HTMLDivElement>(null);
  /** the second it was told to run from, where the page did not name one */
  const [from, setFrom] = useState<number>();
  const playing = second !== undefined || from !== undefined;
  const video = () => el.current?.querySelector('video') ?? undefined;
  /** the button: fill the screen and run, inside the tap */
  const { full, close } = useTheatre(!!wide && media.kind === 'video', () => {
    flushSync(() => ask(true));
    if (away.current) away.current.play();
    else void video()?.play().catch(() => {});
  });
  const up = playing || full;
  /** It stands still, and says at which second. */
  const stop = () => {
    if (away.current) return away.current.stop();
    video()?.pause();
    return video()?.currentTime;
  };
  useImperativeHandle(ref, () => ({
    get el() { return el.current; },
    play: (s: number) => {
      if (away.current) return away.current.play(s);
      const ready = video();
      if (!ready) return setFrom(s);
      ready.currentTime = s;
      void ready.play().catch(() => {});
    },
    stop,
  }), []);
  const drawn = up && media.kind === 'video' && playsHere(how);
  return (
    <div className={`screen${up ? '' : ' warm'}${full ? ' full' : ''}`} data-hold={full ? true : undefined} ref={el} aria-hidden={up ? undefined : true} inert={!up}>
      <div className="film-box">
        {how.how !== 'file' ? <AwayBox key={media.path} ref={away} how={how} title={base(media.path)} second={second} warm={warm} up={up} />
          : up && <video src={`${fileUrl(media.path, media.mtime)}#t=${second ?? from ?? 0}`} controls autoPlay={playing} playsInline />}
      </div>
      {up && !full && (drawn ? <MarkFrame file={media.path} stop={stop} /> : <HeartBar file={media.path} main />)}
      {full && <Rail wide={wide!} onClose={close}>{drawn ? <MarkInRail file={media.path} stop={stop} /> : <Heart file={media.path} main />}</Rail>}
    </div>
  );
}
