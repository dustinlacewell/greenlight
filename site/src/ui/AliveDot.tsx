/** Something is alive now: a green dot that breathes. `waits`: the same dot, hollow, for what stands in line. The words beside it say it too. */
export const AliveDot = ({ waits }: { waits?: boolean }) => <i className={waits ? 'alive-dot waits' : 'alive-dot'} aria-hidden="true" />;
