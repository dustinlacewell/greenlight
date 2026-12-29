/** One quiet line: whether the director works, how long, and who is at work for it. What it does stands in the talk. */
import { useEffect, useState } from 'react';
import type { Standing } from '../../shared/director.ts';
import { AliveDot } from '../ui/AliveDot.tsx';
import { span } from '../ui/format.ts';
import { useNow } from '../ui/useNow.ts';
import { busy, nowWords, workWords } from './rows.ts';

interface Props { standing?: Standing; lost: boolean; onStop: () => void; onStopOne: (id: string) => void }

export function NowLine({ standing, lost, onStop, onStopOne }: Props) {
  const [open, setOpen] = useState(false);
  const [stopping, setStopping] = useState(false);
  const now = useNow();
  const working = standing?.state === 'working';
  const atWork = standing?.atWork ?? [];
  useEffect(() => { if (!working) setStopping(false); }, [working]);
  const minutes = standing?.since ? Math.floor((now - standing.since) / 60_000) : 0;
  return (
    <div className="now-region" data-help="Whether the director works at this moment, and the makers that work for it. Stop breaks off what the director does; its makers go on.">
      {open && atWork.length > 0 && (
        <ul className="at-work">
          {atWork.map((t) => <li key={t.id}><AliveDot /><span>{t.what}</span><button type="button" onClick={() => onStopOne(t.id)} aria-label={`Stop: ${t.what}`}>Stop</button></li>)}
        </ul>
      )}
      <div className="now-line" role="status">
        <p>
          {working && !lost && <AliveDot waits={!!standing.asked.length} />}
          <span>{lost ? 'The site does not answer. Trying again' : !standing ? 'Opening the talk' : stopping ? 'Stopping' : busy(standing) ? 'At work' : nowWords(standing)}</span>
          {working && minutes > 0 && <time>{span(minutes)}</time>}
        </p>
        {atWork.length > 0 && <button type="button" className="work-count" aria-expanded={open} onClick={() => setOpen(!open)}>{workWords(atWork)}</button>}
        {working && <button type="button" className="stop" disabled={stopping || lost} onClick={() => { setStopping(true); onStop(); }}>Stop</button>}
      </div>
    </div>
  );
}
