import type { State } from '../../shared/types.ts';
import type { Steering } from '../steering.ts';

/** Only a production that keeps a timeline has a list to put it on. */
export function NextUpButton({ id, film: { next, editable }, steering }: { id: string; film: Pick<State, 'next' | 'editable'>; steering: Steering }) {
  if (!editable) return null;
  const on = next.includes(id);
  return (
    <button className={on ? 'on' : ''} aria-pressed={on} title="Ask the crew to make this next"
      onClick={() => void steering.apply({ op: 'next', list: on ? next.filter((x) => x !== id) : [...next, id] },
        on ? 'Not asked for next any more.' : 'Asked for next.')}>
      {on ? '✓ Asked for next' : 'Make this next'}
    </button>
  );
}
