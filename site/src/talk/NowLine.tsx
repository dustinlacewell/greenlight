/** One quiet line: whether the director works, how long, what room there is, and who is at work for it. What it does stands in the talk. */
import { useEffect, useState } from 'react';
import type { Standing } from '../../shared/director.ts';
import { Signal } from '../console/Badge.tsx';
import { Key } from '../console/Key.tsx';
import { span } from '../ui/format.ts';
import { useNow } from '../ui/useNow.ts';
import '../styles/dock.css';
import { Room } from './room/Room.tsx';
import { busy, nowWords, workWords } from '../director/rows.ts';

interface Props { standing?: Standing; lost: boolean; onStop: () => void; onStopOne: (id: string) => void; onWindow: (tokens: number) => Promise<void>; onCompact: () => Promise<void> }

export function NowLine({ standing, lost, onStop, onStopOne, onWindow, onCompact }: Props) {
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
        <ul className="dt-at-work">
          {atWork.map((t) => <li key={t.id}><Signal /><span>{t.what}</span><Key kind="danger" onClick={() => onStopOne(t.id)} aria-label={`Stop: ${t.what}`}>Stop</Key></li>)}
        </ul>
      )}
      <div className="dt-now-line" role="status">
        <p>
          {working && !lost && <Signal waits={!!standing.asked.length} />}
          <span>{lost ? 'The site does not answer. Trying again' : !standing ? 'Opening the talk' : stopping ? 'Stopping' : busy(standing) ? 'At work' : nowWords(standing)}</span>
          {working && minutes > 0 && <time>{span(minutes)}</time>}
        </p>
        <div className="dt-gauges" style={{ width: 330 }}><Room size={standing?.size} now={now} working={working} lost={lost} onWindow={onWindow} onCompact={onCompact} /></div>
        {atWork.length > 0 && <Key className="dt-makers" on={open} aria-pressed={undefined} aria-expanded={open} onClick={() => setOpen(!open)}>{workWords(atWork)}</Key>}
        {working && <Key kind="danger" className="dt-stop" busy={stopping} disabled={stopping || lost} onClick={() => { setStopping(true); onStop(); }}>Stop</Key>}
      </div>
    </div>
  );
}
