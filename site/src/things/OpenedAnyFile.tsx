/** A file opened by what it is: a clip, a picture or a sound. */
import type { OpenedProps } from './Opened.tsx';
import { OpenedClip } from './OpenedClip.tsx';
import { OpenedPicture } from './OpenedPicture.tsx';
import { OpenedSound } from './OpenedSound.tsx';
import { fileThing } from './thing.ts';

const OPENED = { clip: OpenedClip, picture: OpenedPicture, sound: OpenedSound };

export function OpenedAnyFile(props: OpenedProps) {
  const Inside = OPENED[fileThing(props.of).kind as keyof typeof OPENED];
  return <Inside {...props} />;
}
