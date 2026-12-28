/** The parts of a technique's page that say at once what it is good for. Pure. */
import { cut } from './words.ts';
import type { Told } from './shapes.ts';

export interface CraftWords { eye?: string; pieces: Told[]; steps?: { name: string; items: Told[] } }
const bare = (text: string) => text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim();
const EYE = /^(to the (eye|ear)|what it does to the (eye|ear)|what one sees)/i;
const TELLS = [/^(why|why it works)\b/i, /^(how it goes wrong|what goes wrong|trap|what went wrong)/i, /^(when not|not when|what it can.t|where not)/i];

/** Sentences while there is room, never half of one where the first is short enough. */
export function brief(text: string, most: number): string {
  const all = bare(text).split(/(?<=[.!?])\s+(?=["'(A-Z0-9])/);
  let out = all[0] ?? '';
  for (const next of all.slice(1)) { if (out.length + next.length + 1 > most) break; out += ` ${next}`; }
  return cut(out, most);
}
const list = (text: string): Told[] => text.split(/^(?=(?:\d+\.|[-*]) )/m).flatMap((t) => {
  const m = /^(?:\d+\.|[-*]) \*\*(.+?)[.:,]?\*\*[.:,]?\s*([\s\S]*)$/.exec(t.trim());
  return m ? [{ name: bare(m[1]), says: brief(m[2].split(/\n\s*\n/)[0], 170) }] : [];
});

export function craftWords(text: string): CraftWords {
  const chapters = text.split(/^##+ +/m).slice(1).map((c) => { const [name, ...rest] = c.split('\n'); return { name: bare(name), says: rest.join('\n').trim() }; });
  const leads = [...text.matchAll(/^\*\*([^*\n]{2,60}?)[.:]\*\*\s*(\S[\s\S]*?)(?=\n\s*\n|$(?![\s\S]))/gm)].map((m) => ({ name: bare(m[1]), says: m[2] }));
  const parts = [...leads, ...chapters].filter((p) => p.says);
  const eye = parts.find((p) => EYE.test(p.name));
  const pieces = TELLS.flatMap((t) => { const p = parts.find((x) => t.test(x.name)); return p ? [{ name: p.name, says: list(p.says).length ? list(p.says).slice(0, 2).map((i) => `${i.name}: ${i.says}`).join(' ') : brief(p.says, 260) }] : []; });
  const steps = chapters.map((c) => ({ name: c.name, items: /^\d+\. /m.test(c.says) ? list(c.says) : [] })).find((c) => c.items.length > 1);
  return { ...(eye ? { eye: brief(eye.says, 340) } : {}), pieces, ...(steps ? { steps: { ...steps, items: steps.items.slice(0, 6) } } : {}) };
}
