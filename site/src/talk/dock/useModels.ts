/** The models and efforts the director can work with. Asked for once, and again when it wakes while none are known; what is chosen comes with the news of the talk. */
import { useEffect, useMemo, useState } from 'react';
import type { Standing } from '../../../shared/director.ts';
import { modelsWith, type Models, type Pair } from '../../../shared/models.ts';

export function useModels(standing: Standing | undefined, choose: (pair: Pair) => Promise<Models>) {
  const [told, setTold] = useState<Models>();
  const known = !!told?.models.length;
  const state = standing?.state;
  useEffect(() => {
    if (known || !state) return;
    let here = true;
    fetch('/api/director/models').then(async (r) => { if (r.ok && here) setTold((await r.json()) as Models); }).catch(() => { /* the page says itself that the site is away */ });
    return () => { here = false; };
  }, [known, state]);
  const models = useMemo(() => (told && standing ? modelsWith(told, standing) : told), [told, standing]);
  return { models, choose: async (pair: Pair) => setTold(await choose(pair)) };
}
