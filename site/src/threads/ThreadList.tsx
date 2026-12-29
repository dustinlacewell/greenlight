/** The feed of a shot, a scene or the film: its threads, the newest post first. */
import { useState } from 'react';
import { saidIn, type Thread } from '../../shared/threads.ts';
import { OneThread } from './OneThread.tsx';
import '../styles/threads.css';

interface Props { threads: Thread[]; about: string; landed?: string; onFile?: (file: string, second?: number) => void; empty: string }
const PAGE = 15;

export function ThreadList({ threads, about, landed, onFile, empty }: Props) {
  const at = landed ? threads.findIndex((t) => saidIn(t).some((s) => s.id === landed)) : -1;
  const [many, setMany] = useState(PAGE);
  const shown = Math.max(many, at + 3);
  if (!threads.length) return <p className="nothing-yet">{empty}</p>;
  return (
    <div className="th-list">
      {threads.slice(0, shown).map((t) => <OneThread key={t.id} thread={t} about={about} landed={landed} onFile={onFile} />)}
      {threads.length > shown && <button type="button" className="th-older" onClick={() => setMany(shown + PAGE)}>Older</button>}
    </div>
  );
}
