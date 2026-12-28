/** A film the crew made. Opened, it plays at once, with its sound. */
import { useState } from 'react';
import type { Playback } from '../shot/playback.ts';
import { Player } from '../shot/Player.tsx';
import { OpenedFile } from './OpenedFile.tsx';
import type { OpenedProps } from './Opened.tsx';
import { useHere } from './here.tsx';
import { SmallFile, type FileProps } from './SmallFile.tsx';
import { useAlong } from './along.ts';
import { TurnOn } from './TurnOn.tsx';
import { factsOf } from './file-facts.ts';

export const Clip = (props: FileProps) => <SmallFile {...props} icon="play" />;

export function OpenedClip({ of, at, name, head }: OpenedProps) {
  const { film, index } = useHere();
  const [playback, setPlayback] = useState<Playback>();
  const facts = factsOf(of, film, index, name);
  const along = useAlong(of);
  return (
    <OpenedFile facts={facts} head={head} playback={playback}>
      <TurnOn along={along} />
      <Player media={facts.media} notes={[]} start={at ?? 0} onPlayback={setPlayback} />
    </OpenedFile>
  );
}
