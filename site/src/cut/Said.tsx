/** One plain line, when the film was changed elsewhere or a change could not be saved. What is not saved stays told. */
import { useEffect } from 'react';
import { useKeeper } from './useKeeper.ts';

const READ_MS = 9000;

export function Said() {
  const { said, stuck, hush } = useKeeper();
  useEffect(() => {
    if (!said || stuck) return;
    const t = setTimeout(hush, READ_MS);
    return () => clearTimeout(t);
  }, [said, stuck, hush]);
  return said ? <div className="toast" role="status" onClick={hush}>{said}</div> : null;
}
