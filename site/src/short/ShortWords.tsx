/** A short line over the cut words. These keep their place unseen, so a line that arrives moves nothing. */
import type { ReactNode } from 'react';
import './short.css';

export const shortClass = (line: string | undefined): string => (line ? ' is-short' : '');

export function ShortWords({ line, children }: { line?: string; children: ReactNode }) {
  return line ? <>{children}<span className="short-line">{line}</span></> : <>{children}</>;
}
