/**
 * One tap says: I love this; a second takes it back (hearts.md). The button never stands inside a link or another
 * button: over a picture it is drawn beside the link that opens it (HeartOn).
 */
import type { ReactNode } from 'react';
import { Icon } from '../deck/icons.tsx';
import { production } from '../production.ts';
import { kindOfPath } from '../shot/kind.ts';
import { nameOfFile } from '../things/file-facts.ts';
import { useHere } from '../things/here.tsx';
import { FolderRound, ToFolder } from '../things/ToFolder.tsx';
import { press, useHeart } from './store.ts';
import '../styles/heart.css';

const WHAT = { video: 'film', image: 'picture', audio: 'sound' };

/** `name`: how a page calls the piece. `main`: it is the piece that is open or judged: the key H is for it. */
interface Props { file: string; name?: string; main?: boolean }

export function Heart({ file, name, main }: Props) {
  const on = useHeart(file);
  const called = name ?? nameOfFile(file, useHere().index);
  if (production.readonly) return null;
  return (
    <button type="button" className="heart" data-main={main || undefined} aria-pressed={on} aria-label={`I love this ${WHAT[kindOfPath(file)]}: ${called}`}
      title={on ? 'You love this. Press to take the heart back.' : 'I love this'} onClick={() => press(file)}>
      <span><Icon name="heart" size={20} /></span>
    </button>
  );
}

/** Where a picture has no button: a small heart if it has one. It is a sign only, so it may stand inside a link. */
export function HeartSign({ file }: { file?: string }) {
  return useHeart(file) ? <span className="heart-over"><span className="heart-sign" role="img" aria-label="You love it"><Icon name="heart" size={12} /></span></span> : null;
}

/** Over the box around it, at its bottom right, and beside it the way to the folder of a film. */
export const HeartOver = (props: Props) => <span className="heart-over"><FolderRound file={props.file} /><Heart {...props} /></span>;

/** Around a picture that is a link or a button of its own. Without a file it is only the picture. */
export const HeartOn = ({ file, name, children, className }: { file?: string; name?: string; children: ReactNode; className?: string }) => (
  <div className={`heart-on${className ? ` ${className}` : ''}`}>{children}{file && <HeartOver file={file} name={name} />}</div>
);

/** In the bar under what plays, where there is nothing to draw on. */
export const HeartBar = (props: Props) => <div className="mk-bar"><ToFolder file={props.file} /><Heart {...props} /></div>;

/** At the right end of the row of a sound. */
export const HeartRow = ({ children, ...heart }: Props & { children: ReactNode }) => <div className="heart-row">{children}<Heart {...heart} /></div>;
