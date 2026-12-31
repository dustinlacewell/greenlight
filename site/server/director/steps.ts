/** The director's steps as they come and go: what is kept and told of each. Nothing leaves here with a key in it. */
import { MOST_ASKED, MOST_SAID, type Step, type StepWhole } from '../../shared/steps.ts';
import { clockText } from '../../../core/formats/times.ts';
import { BARE, doing, kindOf, openSigns, whole } from './in-words.ts';
import { masked } from './mask.ts';
import type { Heard } from './runner.ts';

/** Masked before it is cut: half a key would not be known for one. */
const clean = (text: string): string => openSigns(masked(text));
/** Colours for a terminal say nothing here. */
export const plain = (text: string): string => clean(text.replace(/\u001b\[[0-9;]*[A-Za-z]/g, ''));
const left = (n: number) => `(${n.toLocaleString('en-US')} signs left out)`;
/** Room for the line that says how much is left out. */
const LINE = 40;

export const cutEnd = (text: string, most = MOST_ASKED): string => (text.length <= most ? text : `${text.slice(0, most - LINE)}\n${left(text.length - most + LINE)}`);
export function cutMiddle(text: string, most = MOST_SAID): string {
  if (text.length <= most) return text;
  const half = Math.floor((most - LINE) / 2);
  return `${text.slice(0, half)}\n${left(text.length - 2 * half)}\n${text.slice(-half)}`;
}

/** What goes with the line; the rest is fetched when a step is opened. */
export const light = ({ asked: _, said: __, ...step }: StepWhole): Step => step;
/** A step whose end nobody saw. `until`: when it was surely over. */
export const closed = (step: StepWhole, until: number): StepWhole => ({ ...step, took: Math.max(0, until - step.began), said: [step.said, '(No answer came.)'].filter(Boolean).join('\n\n') });

type Does = Extract<Heard, { is: 'does' }>;
type Did = Extract<Heard, { is: 'did' }>;
interface Parts { root: string; keep(step: StepWhole): void; tell(step: Step): void; now(): Date }

export function stepper({ root, keep, tell, now }: Parts) {
  const open = new Map<string, StepWhole>();
  function put(step: StepWhole): void {
    if (step.took === undefined) open.set(step.id, step);
    else open.delete(step.id);
    // A full disk stops no work.
    try { keep(step); } catch (e) { console.error('a step of the director was not kept:', (e as Error).message); }
    if (!step.by) tell(light(step));
  }
  return {
    /** `after`: the last line of the talk */
    does({ id, tool, input, by }: Does, after?: string): void {
      const asked = cutEnd(clean(whole(tool, input, root)));
      const at = now();
      const words = clean(doing(tool, input, root));
      put({ id, ...(words === BARE ? { bare: true } : {}), ...(by ? { by } : after ? { after } : {}), at: clockText(at), began: at.getTime(), kind: kindOf(tool), words, ...(asked ? { asked } : {}) });
    },
    did({ id, wrong, text, beside }: Did): void {
      const step = open.get(id);
      if (!step) return;
      const said = cutMiddle([step.said, plain(text)].filter(Boolean).join('\n\n'));
      put({ ...step, ...(said ? { said } : {}), ...(wrong ? { wrong } : {}), ...(beside ? { beside } : { took: Math.max(0, now().getTime() - step.began) }) });
    },
    /** The turn is over; makers go on. `all`: the program too, and with it what went on in the background. */
    over(all = false): void {
      for (const step of [...open.values()]) if (all || !(step.beside || step.by)) put(closed(step, now().getTime()));
    },
  };
}
