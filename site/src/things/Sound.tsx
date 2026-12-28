/** A sound the crew made. Opened, it plays at once. */
import { useState } from 'react';
import { Sound as Wave } from '../deck/Sound.tsx';
import type { Playback } from '../shot/playback.ts';
import { factsOf } from './file-facts.ts';
import { useHere } from './here.tsx';
import type { OpenedProps } from './Opened.tsx';
import { OpenedFile } from './OpenedFile.tsx';
import { SmallFile, type FileProps } from './SmallFile.tsx';

export const Sound = (props: FileProps) => <SmallFile {...props} icon="play" />;

export function OpenedSound({ of, at, name, head }: OpenedProps) {
  const { film, index } = useHere();
  const [playback, setPlayback] = useState<Playback>();
  const facts = factsOf(of, film, index, name);
  return (
    <OpenedFile facts={facts} head={head} playback={playback}>
      <Wave media={facts.media} start={at ?? 0} onPlayback={setPlayback} />
    </OpenedFile>
  );
}
