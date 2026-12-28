/** The work on the card: its newest picture, how far it is, since when, and when it is about ready. */
import type { CardRow } from '../../shared/effort.ts';
import { HeartOn } from '../heart/Heart.tsx';
import { LivePicture } from '../ui/LivePicture.tsx';
import { OpenLink } from '../things/OpenLink.tsx';
import { fileThing } from '../things/thing.ts';
import { AliveDot } from '../ui/AliveDot.tsx';
import { hour } from '../ui/format.ts';
import { JobName } from './JobName.tsx';
import { faceWords, farPart, farWords, readyWords } from './words.ts';

export function Drawing({ row, name, now }: { row: CardRow; name?: string; now: number }) {
  const part = farPart(row);
  const far = farWords(row);
  return (
    <article className="drawing">
      {row.face ? <HeartOn file={row.face.path}><OpenLink thing={fileThing(row.face.path)} className="drawing-face" title="Open this picture"><LivePicture of={row.face} width={960} alt="The newest picture of this work" /></OpenLink></HeartOn>
        : <p className="drawing-face is-none">No picture to show yet.</p>}
      <div className="drawing-words">
        <JobName effort={row.effort} name={name} job={row.name} />
        {part !== undefined && <div className="drawing-far" role="progressbar" aria-valuenow={Math.round(part * 100)} aria-label="How far it is"><i style={{ width: `${part * 100}%` }} /></div>}
        <p><AliveDot />{[far, `since ${hour(row.since)}`, readyWords(row.ready, now)].filter(Boolean).join(' · ')}</p>
        {row.face && <small>{faceWords(row, now)}</small>}
      </div>
    </article>
  );
}
