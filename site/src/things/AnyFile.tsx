/** A file by what it is: a clip, a picture or a sound. */
import { Clip, OpenedClip } from './Clip.tsx';
import type { OpenedProps } from './Opened.tsx';
import { OpenedPicture, Picture } from './Picture.tsx';
import type { FileProps } from './SmallFile.tsx';
import { OpenedSound, Sound } from './Sound.tsx';
import { fileThing } from './thing.ts';

const FORM = { clip: Clip, picture: Picture, sound: Sound };

export function AnyFile({ file, ...rest }: FileProps) {
  const Form = FORM[fileThing(file).kind as keyof typeof FORM];
  return <Form file={file} {...rest} />;
}

const OPENED = { clip: OpenedClip, picture: OpenedPicture, sound: OpenedSound };

export function OpenedAnyFile(props: OpenedProps) {
  const Inside = OPENED[fileThing(props.of).kind as keyof typeof OPENED];
  return <Inside {...props} />;
}
