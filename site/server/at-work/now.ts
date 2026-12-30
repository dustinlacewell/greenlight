/** The panel as it stands: what the director's program tells of its makers and commands, put together with what lies on the disk. */
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Agent, AgentPage } from '../../shared/agent.ts';
import type { AtWorkNow, Output } from '../../shared/at-work.ts';
import type { StepWhole } from '../../shared/steps.ts';
import type { Planned } from '../../../core/rules/plans.ts';
import type { AtWork, Standing } from '../../shared/director.ts';
import { pages } from '../../shared/folders.ts';
import { hourPage, lastHour } from '../director/inbox/hour.ts';
import { hostFile, keptIn, type Host } from '../director/keep.ts';
import type { StepsRead } from '../director/steps-file.ts';
import { listPlans } from '../planned/store.ts';
import { alive, cardLine } from '../read/card-line.ts';
import { Refused } from '../../../core/refused.ts';
import { agentsIn, type Known } from './agents.ts';
import { agentsOutside } from './agents-outside.ts';
import { briefs } from './brief.ts';
import { hourEntry } from './hour-entry.ts';
import { makerNow, readBeginnings, startedBy } from './makers.ts';
import { endOf, outputFile } from './output.ts';
import { cardNow, commandNow } from './running.ts';

const textOf = (path: string): string => { try { return readFileSync(path, 'utf8'); } catch { return ''; } };

const since = (path?: string): number | undefined => { const at = path && statSync(path, { throwIfNoEntry: false })?.birthtimeMs; return at ? Math.round(at) : undefined; };

/** Why nobody hands the events out now, where somebody should. */
function plansRest(root: string, planned: Planned[]): string | undefined {
  if (!planned.some((p) => p.next !== undefined && !p.fixed)) return undefined;
  let host: Host | undefined;
  try { host = JSON.parse(textOf(hostFile(root))) as Host; } catch { /* it never ran */ }
  if (!host || !alive(host.pid)) return 'The director is not running. It starts within a minute; missed events run once.';
  return host.plans ? undefined : 'The director is an older version without planned events. It updates when idle; missed events run once.';
}

export function atWorkIn(root: string, steps: StepsRead) {
  const started = startedBy(steps.whole);
  const briefOf = briefs(root);
  const outputOf = (id: string) => outputFile(keptIn(root).read().session, id);
  const sessionNow = () => keptIn(root).read().session;
  /** Who each of them is, by the step that started it and the list of who began. */
  function whoTheyAre() {
    const by = started(steps.all());
    const session = sessionNow();
    const began = readBeginnings(textOf(join(root, pages.begun)));
    return { by, maker: (t: AtWork) => makerNow(t, by.get(t.id), began, by.has(t.id) || t.job ? undefined : briefOf(session, t.id)) };
  }
  const agents = agentsIn({ root, session: sessionNow, brief: (id) => briefOf(sessionNow(), id)?.asked });
  function known({ atWork }: Standing): Known {
    const { maker } = whoTheyAre();
    return { makers: atWork.filter((t) => t.maker).map(maker), was: (id, what) => maker({ id, what, maker: true }) };
  }
  function outside({ atWork }: Standing) {
    const { maker } = whoTheyAre();
    return agentsOutside(steps.all(), atWork.filter((t) => t.job).map(maker), maker);
  }
  return {
    /** Those at work, then those lately done. */
    agents(standing: Standing, now = Date.now()): Agent[] {
      const inside = agents.list(known(standing), now);
      return [...inside, ...outside(standing).done(now)].sort((a, b) => (b.ended ?? Infinity) - (a.ended ?? Infinity) || 0);
    },
    agent(standing: Standing, id: string): AgentPage {
      const theirs = outside(standing);
      return theirs.has(id) ? theirs.page(id) : agents.page(known(standing), id);
    },
    stepOf(id: string, step: string): StepWhole | undefined {
      const one = steps.whole(step);
      return one?.by === id ? one : agents.step(id, step);
    },
    pictureOf: agents.picture,
    now({ atWork }: Standing, now = Date.now()): AtWorkNow {
      const { by, maker } = whoTheyAre();
      const makers = atWork.filter((t) => t.maker).map(maker);
      const page = hourPage(root);
      const planned = [...(page ? [hourEntry(page, lastHour(root), now)] : []), ...listPlans(root)];
      const rests = plansRest(root, planned);
      return {
        makers,
        running: [
          ...atWork.filter((t) => !t.maker).map((t) => commandNow(t, by.get(t.id), makers, since(outputOf(t.id)))),
          ...cardLine(root, now).map((t) => cardNow(t, makers)),
        ],
        planned, ...(rests ? { plansRest: rests } : {}),
      };
    },
    /** Only of what runs now: nothing else of the session's files is given out. */
    output({ atWork }: Standing, id: string): Output {
      const path = atWork.some((t) => t.id === id && !t.maker) ? outputOf(id) : undefined;
      if (!path) throw new Refused('its output cannot be read: it has ended, or it wrote none');
      return endOf(path);
    },
  };
}
