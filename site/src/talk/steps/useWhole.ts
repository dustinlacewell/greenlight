/** All that is kept of one step. It is fetched only when it is wanted, and again at its end where it still ran. */
import { useEffect, useState } from 'react';
import type { Step, StepWhole } from '../../../shared/steps.ts';

export function useWhole({ id, took }: Step, wanted: boolean): { whole?: StepWhole; wrong?: string } {
  const [got, setGot] = useState<{ whole?: StepWhole; wrong?: string }>({});
  useEffect(() => {
    if (!wanted) return;
    let here = true;
    const tell = (wrong: string) => here && setGot((was) => ({ ...was, wrong }));
    void (async () => {
      try {
        const answer = await fetch(`/api/director/steps/${encodeURIComponent(id)}`);
        if (!answer.ok) return tell(answer.status === 404 ? 'No longer available' : 'Could not load');
        const { step } = (await answer.json()) as { step: StepWhole };
        if (here) setGot({ whole: step });
      } catch { tell('Site offline'); }
    })();
    return () => { here = false; };
  }, [id, took, wanted]);
  return got;
}
