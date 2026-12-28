/** What they loved, whether it is kept, and who calls on a part. Pure. */
import type { Keeping } from './studio-shapes.ts';

export interface Praised { title: string; file?: string; kind: string; when: string; grade?: string }
export interface LovedRow { name: string; file: string; page: string; day: string }
/** A thing in stock: the words of its card, and whether it has its proof. */
export interface Stocked { id: string; text: string; proven: boolean }

/** A verdict's title up to what it says about the version: "QUAY: quay-2.mp4" and "QUAY, that evening" are QUAY. */
export const nameOf = (title: string): string => title.split(/[:,(]/)[0].trim();

/**
 * Every film and picture of ours that they loved, the newest word first. Where one name begins another they are one
 * thing, and the newest stands. `verdicts` with a file are of our own work.
 */
export function lovedThings(verdicts: Praised[]): LovedRow[] {
  const all = verdicts.filter((v) => v.grade === 'loved' && v.file)
    .map((v) => ({ name: nameOf(v.title), file: v.file!, page: v.kind, day: v.when }))
    .sort((a, b) => b.day.localeCompare(a.day));
  const out: LovedRow[] = [];
  for (const one of all) if (!out.some((k) => k.name.startsWith(one.name) || one.name.startsWith(k.name))) out.push(one);
  return out;
}

/** A part whose card says `loved: <name>` holds it; without its proof it is not stock yet. */
export function keepingOf(name: string, parts: Stocked[]): { state: Keeping; part?: string } {
  const line = new RegExp(`^loved:[ \\t]*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[ \\t]*$`, 'im');
  const holders = parts.filter((p) => line.test(p.text.replace(/\r\n?/g, '\n')));
  const done = holders.find((p) => p.proven);
  if (done) return { state: 'kept', part: done.id };
  return holders.length ? { state: 'being kept', part: holders[0].id } : { state: 'not kept yet' };
}

/** A file of code that calls on the part, by its place or by one of its modules. */
export function callsOn(code: string, id: string, modules: string[]): boolean {
  const at = id.split('/').map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[/\\\\]+');
  return new RegExp([`(?<![\\w-])${at}(?![\\w-])`, ...modules.map((m) => `(?:from|import) ${m}\\b`)].join('|')).test(code);
}

/** A module's name says which part it is only when no other part has a file of that name and nobody would call one so by chance. */
export const ownModules = (part: string, scripts: string[], others: string[]): string[] => {
  const common = new Set(['test', 'make', 'proof', 'look', 'card', 'run', '__init__', 'demo', 'make_proof']);
  const theirs = new Set(others);
  return scripts.filter((f) => !theirs.has(f)).map((f) => f.replace(/\.py$/, ''))
    .filter((m) => !common.has(m) && (m.includes('_') || m === part));
};
