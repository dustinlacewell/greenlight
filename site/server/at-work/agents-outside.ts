/** The agents of a director from outside, at work and lately done: nothing is kept of them but the steps that carry their job. Pure. */
import type { Agent, AgentPage } from '../../shared/agent.ts';
import type { Step } from '../../shared/steps.ts';
import type { AtWork } from '../../shared/director.ts';
import type { Maker } from '../../shared/at-work.ts';
import { jobWords } from '../director/makers-outside.ts';

const DAY = 86_400_000;
const MOST = 400;
const endOf = (s: Step): number => s.began + (s.took ?? 0);

/** `who`: with its departments, out of the list of who began */
export function agentsOutside(all: Step[], working: Maker[], who: (one: AtWork) => Maker) {
  const stepsBy = (job: string): Step[] => all.filter((s) => s.by === job);
  function agentOf(job: string): Agent {
    const steps = stepsBy(job);
    return working.find((m) => m.id === job)
      ?? { ...who({ id: job, what: jobWords(job), maker: true, job, since: steps[0]?.began }), ended: Math.max(...steps.map(endOf)) };
  }
  return {
    has: (job: string): boolean => working.some((m) => m.id === job) || all.some((s) => s.by === job),
    /** Those lately done, the newest first. */
    done: (now: number): Agent[] => [...new Set(all.flatMap((s) => (s.by && now - endOf(s) < DAY ? [s.by] : [])))]
      .filter((job) => !working.some((m) => m.id === job)).map(agentOf).sort((a, b) => b.ended! - a.ended!),
    page(job: string): AgentPage {
      const steps = stepsBy(job);
      return { agent: agentOf(job), brief: '', items: steps.slice(-MOST).map((step) => ({ is: 'step', step })), cut: steps.length > MOST };
    },
  };
}
