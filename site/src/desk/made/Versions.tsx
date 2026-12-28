/**
 * Where nothing else is written: each version they saw, with their mark and their words under it, and below two of them
 * side by side with what they said of the first.
 */
import { useEffect, useRef } from 'react';
import type { MadeVersion, MadeVersions } from '../../../server/model/made-types.ts';
import { HeartOn } from '../../heart/Heart.tsx';
import { Mark } from '../../ui/Mark.tsx';
import { hours } from '../../ui/format.ts';
import type { OpenSource } from './openSource.ts';
import { Pic } from './Pic.tsx';
import { Strip } from './Step.tsx';
import { Panel } from '../../ui/Panel.tsx';

const RANK = { refused: 0, mixed: 1, liked: 2, loved: 3 };

/** The newest words that a better version came after; else the newest words with a version after them. */
export function firstPair(steps: MadeVersion[]): number {
  const worded = steps.flatMap((s, i) => (s.words && steps[i + 1] ? [i] : []));
  const better = worded.filter((i) => steps[i].mark && steps[i + 1].mark && RANK[steps[i + 1].mark!] > RANK[steps[i].mark!]);
  return better.at(-1) ?? worded.at(-1) ?? steps.length - 1;
}

interface Props { versions: MadeVersions; at: number; onPick: (at: number) => void; onOpen: OpenSource }

export function VersionRows({ versions, at, onPick, onOpen }: Props) {
  const row = useRef<HTMLOListElement>(null);
  // The newest stands at the right: the row opens there.
  useEffect(() => { if (row.current) row.current.scrollLeft = row.current.scrollWidth; }, [versions.steps.length]);
  return (
    <div className="made-poor">
      <h4>You</h4>
      <ol ref={row}>
        {versions.steps.map((s, i) => (
          <li key={s.pic.path} className={i === at || i === at + 1 ? 'on' : ''}>
            <time>{hours(s.hour)}</time>
            <button className="made-shot" title="Look at it" onClick={() => { onPick(i); onOpen({ file: s.pic }); }}><Pic pic={s.pic} wide={360} /></button>
            <button className="made-mine" title={s.words ? `${s.words}\n\nShow it below` : 'Show it below'} onClick={() => onPick(i)}>
              {s.mark ? <Mark grade={s.mark} /> : <span className="mark">no mark</span>}
              {s.words && <q>{s.words}</q>}
            </button>
          </li>
        ))}
      </ol>
      {[['Rivals', 'None'], ['Hard critic', 'None'], ['Talk', 'None on record']].map(([name, none]) => (
        <div key={name} className="made-hollow"><h4>{name}</h4><p>{none}</p></div>
      ))}
    </div>
  );
}

const Version = ({ of, onOpen }: { of: MadeVersion; onOpen: OpenSource }) => (
  <div className="made-side">
    <time>{hours(of.hour)}</time>
    <div className="made-grid n1"><HeartOn file={of.pic.cell ? undefined : of.pic.path}><button title="Look at it" onClick={() => onOpen({ file: of.pic })}><Pic pic={of.pic} wide={1280} /></button></HeartOn></div>
  </div>
);

export function VersionPair({ versions, at, onOpen }: Omit<Props, 'onPick'>) {
  const before = versions.steps[at];
  const after = versions.steps[at + 1];
  const strip = versions.strip.map((f) => ({ ...f, on: f.pic.path === before.pic.path || f.pic.path === after?.pic.path || undefined }));
  return (
    <Panel className="made-low" icon="made" name={hours(after ? `${before.hour} to ${after.hour}` : before.hour)}
      actions={<Strip strand={{ id: 'versions', name: 'Versions', strip }} onOpen={onOpen} />}
      help="Two versions, one after the other, and what you said of the first.">
      <div className="made-step">
        <Version of={before} onOpen={onOpen} />
        <div className="made-against">
          <time>You</time>
          {before.words ? <blockquote>“{before.words}”</blockquote> : <p className="made-none">You said nothing of it.</p>}
        </div>
        {after ? <Version of={after} onOpen={onOpen} /> : <div />}
      </div>
    </Panel>
  );
}
