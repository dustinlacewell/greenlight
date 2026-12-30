/** The list at the side and the one that is open, asked for again while the window stands there. One that is done is not asked for twice. */
import { useEffect, useState } from 'react';
import type { Agent, AgentPage, Agents } from '../../../shared/agent.ts';

const DOOR = '/api/director/agents';
const EVERY = 3000;
export const stepsOfAgent = (id: string): string => `${DOOR}/${encodeURIComponent(id)}/steps/`;

/** Asks now and again until `then` answers that it is enough. */
function useAsking<T>(url: string | undefined, enough: (got: T) => boolean): { got?: T; failed?: string } {
  const [state, setState] = useState<{ url?: string; got?: T; failed?: string }>({});
  useEffect(() => {
    if (!url) return;
    let here = true;
    let next: ReturnType<typeof setTimeout> | undefined;
    const ask = async () => {
      let done = false;
      try {
        const answer = document.hidden ? undefined : await fetch(url);
        if (answer && here) {
          const said = (await answer.json()) as T & { error?: string };
          if (!here) return;
          if (answer.ok) { setState({ url, got: said }); done = enough(said); } else setState({ url, failed: 'No longer available' });
        }
      } catch { /* the toast says that the site is away; what was known stays */ }
      if (here && !done) next = setTimeout(() => void ask(), EVERY);
    };
    void ask();
    return () => { here = false; clearTimeout(next); };
    // `enough` only reads what it is given.
  }, [url]);
  return state.url === url ? state : {};
}
export const useAgentList = (): Agent[] | undefined => useAsking<Agents>(DOOR, () => false).got?.agents;
/** `ended`: asked for once more when it stops. */
export const useAgent = (id: string | undefined, ended: boolean) => useAsking<AgentPage>(id && `${DOOR}/${encodeURIComponent(id)}${ended ? '?ended' : ''}`, ({ agent }) => ended && agent.ended !== undefined);
