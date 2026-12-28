/** The notes that name a second of this film, in the film's order. One tap goes there. */
import type { Entry } from '../../shared/types.ts';
import { length } from '../ui/format.ts';

export function NoteTimes({ notes, file, onJump }: { notes: Entry[]; file: string; onJump: (second: number) => void }) {
  const timed = notes.filter((n) => n.note?.file === file && n.note.second !== undefined).sort((a, b) => a.note!.second! - b.note!.second!);
  if (timed.length === 0) return null;
  return (
    <ul className="note-times">
      {timed.map((n) => (
        <li key={n.id}>
          <button onClick={() => onJump(n.note!.second!)}><time>{length(n.note!.second!)}</time><span>{n.body || 'Your drawing'}</span></button>
        </li>
      ))}
    </ul>
  );
}
