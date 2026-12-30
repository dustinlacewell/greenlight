/** A number that waits for them, behind a small lit window. */
export const Badge = ({ count, title }: { count: number; title?: string }) => (count > 0 ? <em className="badge" title={title}>{count > 99 ? '99+' : count}</em> : null);
/** Somebody is at work: a lamp that breathes slowly. `waits`: it is dark and only its rim is seen, for what stands in line. */
export const Signal = ({ waits }: { waits?: boolean }) => <i className={`signal${waits ? ' waits' : ''}`} aria-hidden="true" />;
