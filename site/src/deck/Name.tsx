import type { ReactNode } from 'react';
import { useUndoBar } from './undo.ts';

/**
 * A name is never cut: a long one takes a smaller size and more lines, and the picture gives up a moment. `words`: what
 * the crew says about it, in whole sentences; all of it is shown.
 */
export function Name({ title, line, words, kicker, children }: { title: string; line?: string; words?: string; kicker?: string; children?: ReactNode }) {
  const bar = useUndoBar();
  return (
    <div className="name">
      {bar}
      {kicker && <p className="kicker">{kicker}</p>}
      <h1 className={title.length > 44 ? 'long' : ''}>{title}</h1>
      {line && <p>{line}</p>}
      {words && <p className="says">{words}</p>}
      {children}
    </div>
  );
}
