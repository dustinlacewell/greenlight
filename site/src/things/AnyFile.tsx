/** The small form of a file by what it is: a clip, a picture or a sound. */
import { Clip } from './Clip.tsx';
import { Picture } from './Picture.tsx';
import type { FileProps } from './SmallFile.tsx';
import { Sound } from './Sound.tsx';
import { fileThing } from './thing.ts';

const FORM = { clip: Clip, picture: Picture, sound: Sound };

export function AnyFile({ file, ...rest }: FileProps) {
  const Form = FORM[fileThing(file).kind as keyof typeof FORM];
  return <Form file={file} {...rest} />;
}
