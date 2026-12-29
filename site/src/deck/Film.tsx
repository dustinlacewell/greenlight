/** A film of a card: its moments, and the player that a tap on one grows into. */
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Media } from '../../shared/types.ts';
import { takeArrival } from '../shot/arrival.ts';
import { Moments } from './Moments.tsx';
import { grow } from './motion.ts';
import type { Wide } from './Rail.tsx';
import { Screen, type ScreenHandle } from './Screen.tsx';

/** `film`: what is in front is a film, so it may run as soon as the card stands. */
export function usePlaying(film = true) {
  const screen = useRef<ScreenHandle>(null);
  const [second, setSecond] = useState<number | undefined>(() => (film && takeArrival() ? 0 : undefined));
  /** All of it happens inside the tap: a phone lets a film sound only then. */
  const play = (s: number, from: DOMRect) => {
    flushSync(() => setSecond(s));
    screen.current?.play(s);
    if (screen.current?.el) grow(screen.current.el, from);
  };
  return { screen, second, play, stop: () => setSecond(undefined) };
}

export function Film({ media, room, wide }: { media: Media; room: { width: number; height: number }; wide?: Wide }) {
  const { screen, second, play } = usePlaying();
  const [seen, setSeen] = useState(false);
  return (
    <>
      {second === undefined && <Moments media={media} room={room} onPlay={play} onFirst={() => setSeen(true)} />}
      <Screen ref={screen} media={media} second={second} warm={seen} wide={wide} />
    </>
  );
}
