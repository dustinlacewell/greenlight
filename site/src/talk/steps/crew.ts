/** Who is behind an id, also when it is over: first those at work now, then the steps on this page that started one. Each start is fetched once. */
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { AtWorkNow } from '../../../shared/at-work.ts';
import type { Step, StepWhole } from '../../../shared/steps.ts';
import { door } from '../../departments/data.ts';
import { idIn, memberIn, memberWords, messageIn, type Member } from './member.ts';
import { kindOf } from './kinds.ts';

async function told<T>(url: string): Promise<T | undefined> {
  try { const answer = await fetch(url); return answer.ok ? ((await answer.json()) as T) : undefined; } catch { return undefined; }
}
export const wholeOf = async (id: string): Promise<StepWhole | undefined> => (await told<{ step: StepWhole }>(`/api/director/steps/${encodeURIComponent(id)}`))?.step;
/** how long an answer of who is at work holds */
const FRESH = 5000;

class Crew {
  steps: Step[] = [];
  private names?: Promise<Record<string, string>>;
  private started = new Map<string, Promise<StepWhole | undefined>>();
  private now?: { at: number; got: Promise<AtWorkNow | undefined> };

  private called(): Promise<Record<string, string>> {
    return (this.names ??= told<{ rows: { id: string; name: string }[] }>(door.list).then((got) => {
      if (!got) this.names = undefined;
      return Object.fromEntries((got?.rows ?? []).map((d) => [d.id, d.name]));
    }));
  }
  private atWork(): Promise<AtWorkNow | undefined> {
    if (!this.now || Date.now() - this.now.at > FRESH) this.now = { at: Date.now(), got: told<AtWorkNow>('/api/director/at-work') };
    return this.now.got;
  }
  private start(id: string): Promise<StepWhole | undefined> {
    const known = this.started.get(id);
    if (known) return known;
    const it = wholeOf(id).then((step) => { if (!step || !idIn(step.said)) this.started.delete(id); return step; });
    this.started.set(id, it);
    return it;
  }
  private async behind(id: string, names: Record<string, string>): Promise<Member | undefined> {
    const maker = (await this.atWork())?.makers.find((m) => m.id === id);
    if (maker?.departments.length) return maker;
    const starts = await Promise.all(this.steps.filter((s) => kindOf(s) === 'maker').map((s) => this.start(s.id)));
    const step = starts.findLast((s) => s && idIn(s.said) === id);
    return step ? memberIn(step, names) : maker && { ...maker, job: maker.job ?? maker.what };
  }
  /** The departments a step is about, in words; empty: not known. */
  async of(step: StepWhole): Promise<string> {
    const names = await this.called();
    if (kindOf(step) === 'message') { const { to } = messageIn(step.asked); return to ? memberWords(await this.behind(to, names), names) || to : ''; }
    const [id, own] = [idIn(step.said), memberIn(step, names)];
    return memberWords(own.departments.length || !id ? own : (await this.behind(id, names)) ?? own, names);
  }
}
export const CrewContext = createContext(new Crew());
export function useCrew(steps: Step[]): Crew {
  const crew = useRef<Crew>(undefined);
  crew.current ??= new Crew();
  const it = crew.current;
  useEffect(() => { it.steps = steps; }, [it, steps]);
  return it;
}
/** Of the step that starts one, or writes to one. */
export function useWho(step?: StepWhole): string {
  const crew = useContext(CrewContext);
  const [who, setWho] = useState('');
  useEffect(() => {
    if (!step) return;
    let here = true;
    void crew.of(step).then((words) => { if (here) setWho(words); });
    return () => { here = false; };
  }, [crew, step]);
  return who;
}
