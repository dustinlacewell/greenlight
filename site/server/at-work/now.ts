/** The panel as it stands: what the director's program tells of its makers and commands, put together with what lies on the disk. */
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import type { AtWorkNow, Output, Planned } from '../../shared/at-work.ts';
import type { Standing } from '../../shared/director.ts';
import { pages } from '../../shared/folders.ts';
import { hourPage, lastHour } from '../director/hour.ts';
import { hostFile, keptIn, type Host } from '../director/keep.ts';
import type { StepsRead } from '../director/steps-file.ts';
import { listPlans } from '../planned/store.ts';
import { alive, cardLine } from '../read/card-line.ts';
import { Refused } from '../write/ops.ts';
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
  if (!host || !alive(host.pid)) return 'The director\u2019s program does not run. The site starts it within a minute, and what was missed is handed over once.';
  return host.plans ? undefined : 'The director\u2019s program is an older one that does not know planned events. It is exchanged when a newer site runs and nothing is in hand; what was missed is then handed over once.';
}

export function atWorkIn(root: string, steps: StepsRead) {
  const started = startedBy(steps.whole);
  const briefOf = briefs(root);
  const outputOf = (id: string) => outputFile(keptIn(root).read().session, id);
  return {
    now({ atWork }: Standing, now = Date.now()): AtWorkNow {
      const by = started(steps.all());
      const { session } = keptIn(root).read();
      const began = readBeginnings(textOf(join(root, pages.begun)));
      const makers = atWork.filter((t) => t.maker).map((t) => makerNow(t, by.get(t.id), began, by.has(t.id) ? undefined : briefOf(session, t.id)));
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
      if (!path) throw new Refused('its output cannot be read: it is over, or it never wrote any');
      return endOf(path);
    },
  };
}
