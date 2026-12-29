/** YouTube's player, built from the video's id. The frame is made here, so that it alone sends where it is from. */
import { useEffect, useRef } from 'react';
import type { Playback } from './playback.ts';
import { youtubeApi, type YouTubeControls } from './youtubeApi.ts';
import { fromYouTube } from './youtubePlayback.ts';

/** `start`: begin at this second, and play at once. */
interface Props { id: string; title: string; start?: number; onPlayback: (p: Playback | undefined) => void; onChange?: () => void; onFail: () => void }

export function frameFor(id: string, title: string, start?: number): HTMLIFrameElement {
  const frame = document.createElement('iframe');
  // YouTube refuses a player that is told nothing of the page (error 153). Set before the address.
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.title = title;
  const query = new URLSearchParams({ enablejsapi: '1', playsinline: '1', rel: '0', origin: location.origin,
    ...(start === undefined ? {} : { start: String(Math.floor(start)), autoplay: '1' }) });
  frame.src = `https://www.youtube-nocookie.com/embed/${id}?${query}`;
  return frame;
}

export function YouTubePlayer({ id, title, start, ...on }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const told = useRef(on);
  told.current = on;
  useEffect(() => {
    let alive = true;
    let player: YouTubeControls | undefined;
    const frame = frameFor(id, title, start);
    box.current!.append(frame);
    const fail = () => { if (alive) told.current.onFail(); };
    const deadline = setTimeout(fail, 20_000);
    void youtubeApi().then((YT) => {
      if (!alive) return;
      player = new YT.Player(frame, { events: {
        onReady: () => {
          clearTimeout(deadline);
          if (!alive) return;
          if (start !== undefined) player!.playVideo();
          told.current.onPlayback(fromYouTube(player!));
        },
        onStateChange: () => {
          // the page must not renew itself under a running film
          if (box.current) box.current.dataset.playing = String([1, 3].includes(player!.getPlayerState()));
          told.current.onChange?.();
        },
        onError: fail,
      } });
    }, fail);
    return () => {
      alive = false;
      clearTimeout(deadline);
      told.current.onPlayback(undefined);
      player?.destroy();
      frame.remove();
    };
  }, [id, title, start]);
  return <div className="youtube" ref={box} />;
}
