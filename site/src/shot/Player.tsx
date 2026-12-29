/** One large picture, film or sound: from this machine, or, outside the house, a film through YouTube. */
import { useContext, useEffect, useRef, useState } from 'react';
import type { Entry, Media } from '../../shared/types.ts';
import type { Mark } from '../film/FilmView.tsx';
import { MarkFrame, MarkPicture } from '../markup/MarkFrame.tsx';
import { KeysFrom } from '../things/layer.ts';
import { open } from '../things/open.ts';
import { fileThing } from '../things/thing.ts';
import { HeartBar } from '../heart/Heart.tsx';
import { AtField } from './AtField.tsx';
import { AwayFilm } from './AwayFilm.tsx';
import { useShowing } from './away.ts';
import { playsHere } from './showing.ts';
import { LocalStage } from './LocalStage.tsx';
import { NoteTimes } from './NoteTimes.tsx';
import type { Playback } from './playback.ts';

/** `onMark`: where it is given, a click on the picture sets a point. `start`: begin at this second, and play at once; `still`: stand there and wait. */
interface Props {
  media: Media; notes: Entry[]; mark?: Mark; onMark?: (m?: Mark) => void; start?: number; still?: boolean; onPlayback?: (p?: Playback) => void;
}

/** Space plays and stops; F fills the screen with the film, or opens the picture. */
function useStageKeys(playback: React.RefObject<Playback | undefined>, enlarge?: () => void) {
  const opened = useContext(KeysFrom);
  useEffect(() => {
    const whose = opened?.current ?? document;
    const on = (e: Event) => {
      if (!(e instanceof KeyboardEvent)) return;
      if (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test((e.target as HTMLElement).tagName) || e.ctrlKey) return;
      const p = playback.current;
      if (e.key === ' ' && p) { e.preventDefault(); if (p.paused()) p.play(); else p.pause(); }
      if (e.key === 'f') {
        const video = whose.querySelector<HTMLVideoElement>('.stage video');
        if (video) void video.requestFullscreen(); else enlarge?.();
      }
    };
    const from = opened?.current ?? window;
    from.addEventListener('keydown', on);
    return () => from.removeEventListener('keydown', on);
  }, [playback, enlarge, opened]);
}

export function Player({ media, notes, mark, onMark, start, still, onPlayback }: Props) {
  const [playback, setOwn] = useState<Playback>();
  const setPlayback = (p?: Playback) => { setOwn(p); onPlayback?.(p); };
  const held = useRef<Playback>(undefined);
  held.current = playback;
  useStageKeys(held, media.kind === 'image' ? () => open(fileThing(media.path)) : undefined);
  // A film that is still loading does not know its second yet.
  const stop = () => { held.current?.pause(); return held.current?.duration() ? held.current.time() : start; };
  const screen = useShowing()(media);
  const draw = media.kind === 'video' && playsHere(screen) && <MarkFrame file={media.path} stop={stop} />;
  const drawPicture = media.kind === 'image' && <MarkPicture file={media.path} />;
  return (
    <>
      {screen.how === 'file' ? (
        <LocalStage media={media} notes={notes} mark={mark} onMark={onMark} playback={playback} onPlayback={setPlayback} start={start} still={still} />
      ) : (
        <div className="stage away-stage">
          <AwayFilm media={media} screen={screen} start={start} onPlayback={setPlayback}>
            {onMark && <AtField file={media.path} mark={mark} onMark={onMark} playback={playback} />}
          </AwayFilm>
        </div>
      )}
      {draw || drawPicture || (screen.how !== 'file' && <HeartBar file={media.path} main />)}
      {playback && <NoteTimes notes={notes} file={media.path} onJump={playback.seek} />}
    </>
  );
}
