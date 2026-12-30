/** What was said, as the page of a shot shows it: face, name and time, the words, "Reply" and the comments beneath. */
import type { Thread } from '../../shared/threads.ts';
import { Posts } from '../room/Posts.tsx';
import { mediaOf, nameOfFile } from './file-facts.ts';
import { useHere } from './here.tsx';
import { open } from './open.ts';
import { fileThing } from './thing.ts';
import '../styles/glass.css';
import '../styles/shot-page.css';
import '../styles/shot-talk.css';
import '../styles/shot-page-phone.css';

interface Props {
  threads: Thread[];
  /** the file that is large beside them */
  here?: string;
  /** to this second of it */
  onSecond?: (second: number) => void;
  empty: string;
}

export function Remarks({ threads, here, onSecond, empty }: Props) {
  const { index } = useHere();
  const onFile = (file: string, second?: number) => {
    if (file === here && second !== undefined && onSecond) onSecond(second);
    else open(fileThing(file, { at: second }));
  };
  return (
    <div className="sp-said cutroom">
      <Posts threads={threads} here={here} known={(file) => ({ media: mediaOf(file, index), name: nameOfFile(file, index) })} onFile={onFile} empty={empty} />
    </div>
  );
}
