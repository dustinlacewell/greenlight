/** Lines under each other; one film plays at a time. */
import { useState, type ReactNode } from 'react';
import type { Line } from '../../shared/effort.ts';
import { LineRow } from './LineRow.tsx';
import '../styles/lines.css';

/** `thing`: where a word about a line goes. `before`: what stands above a line, by its key. */
interface Props { lines: Line[]; thing: string; before?: Record<string, ReactNode> }

export function Lines({ lines, thing, before = {} }: Props) {
  const [playing, setPlaying] = useState<string>();
  return (
    <ol className="lines">
      {lines.map((line) => (
        <li key={line.key}>
          {before[line.key]}
          <LineRow line={line} thing={thing} playing={playing} onPlay={setPlaying} />
        </li>
      ))}
    </ol>
  );
}
