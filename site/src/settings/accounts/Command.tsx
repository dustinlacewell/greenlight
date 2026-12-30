/** The one line they run in a terminal of their own, and a key that takes it along. */
import { useEffect, useRef, useState } from 'react';
import { IconAct } from '../IconAct.tsx';

export function Command({ line }: { line: string }) {
  const [copied, setCopied] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!copied) return;
    const later = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(later);
  }, [copied]);
  const copy = async () => {
    // Where the browser gives no clipboard, the line is marked, ready for Ctrl+C.
    try { await navigator.clipboard.writeText(line); setCopied(true); } catch { field.current?.select(); }
  };
  return (
    <div className="settings-well settings-field command">
      <input ref={field} readOnly value={line} aria-label="The line to run" spellCheck={false} onFocus={(e) => e.currentTarget.select()} />
      <IconAct sign={copied ? 'check' : 'copy'} name={copied ? 'Copied' : 'Copy'} onClick={() => void copy()} />
    </div>
  );
}
