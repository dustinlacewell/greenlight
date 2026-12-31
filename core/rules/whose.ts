/**
 * Whose job is it: the departments behind a job, a voice, a name or a file. What a job began with counts first
 * (docs/formats/begun.md), else the voice it speaks with. A department also answers to what it `was` called before
 * (docs/formats/page-heads.md). Pure.
 */
import type { Begun } from '../formats/begun.ts';

export interface Named { id: string; was: readonly string[] }
/** `at`: epoch milliseconds */
export type Beginning = Omit<Begun, 'at'> & { at: number };

const MINUTE = 60_000;
const words = (text: string) => text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
/** "light" is "light-and-sky" */
const first = (id: string) => id.split('-')[0];
/** A job that goes on under a number is the same piece of work: "boat-2" and "boat". */
const stem = (job: string) => job.replace(/-\d+$/, '');
const slug = (who: string) => who.trim().toLowerCase().replace(/\s+/g, '-');

export function whose(departments: readonly Named[], beginnings: readonly Beginning[] = []) {
  // The name of today goes before one of earlier days.
  const known = new Map<string, string>();
  const know = (name: string, id: string) => { if (name && !known.has(name)) known.set(name, id); };
  for (const { id } of departments) know(id, id);
  for (const { id } of departments) know(first(id), id);
  for (const { id, was } of departments) for (const old of was) know(old, id);
  for (const { id, was } of departments) for (const old of was) know(first(old), id);

  const inOrder = (some: Iterable<string>): string[] => { const have = new Set(some); return departments.map((d) => d.id).filter((id) => have.has(id)); };
  const of = (b?: Beginning): string[] => inOrder((b?.departments ?? []).flatMap((name) => known.get(name) ?? []));
  /** oldest first, as they stand on the page */
  const by = (key: (b: Beginning) => string) => {
    const out = new Map<string, Beginning[]>();
    for (const b of beginnings) out.set(key(b), [...(out.get(key(b)) ?? []), b]);
    return (name: string, till = Infinity) => out.get(name)?.findLast((b) => b.at <= till);
  };
  const [byJob, byStem, byPlace] = [by((b) => b.job), by((b) => stem(b.job)), by((b) => b.place)];

  /** "Light", "the sound maker", "light-and-sky". The director speaks for none. */
  const ofVoice = (who: string): string | undefined => {
    const said = words(who).filter((w) => w !== 'the' && w !== 'maker');
    return /^director$/i.test(who.trim()) ? undefined : known.get(said[0] ?? '');
  };
  const ofWho = (who: string): string[] => {
    const job = slug(who);
    const began = of(byJob(job) ?? byStem(job));
    return began.length ? began : inOrder([ofVoice(who) ?? '']);
  };
  /** The job that had begun by then and whose name the file has, or its innermost folder; else the one begun for that very folder. */
  const ofFile = (path: string, made: number): string[] => {
    const parts = path.replace(/\.\w+$/, '').split('/');
    const till = made + MINUTE;
    for (let i = parts.length - 1; i >= 0; i--) {
      const found = byStem(parts[i], till) ?? byJob(parts[i], till);
      if (found) return of(found);
    }
    const folders = parts.slice(0, -1);
    // A whole scene is nobody's: the place must name a folder in it.
    for (let from = 0; from < folders.length - 1; from++) {
      const found = byPlace(folders.slice(from).join('/'), till);
      if (found) return of(found);
    }
    return [];
  };
  return {
    /** all words a department goes by */
    names: new Set(known.keys()), inOrder, ofVoice, ofWho, ofFile,
    /** by which one calls it: its own names and those of its jobs */
    calls: (id: string): string[] => [...[...known].flatMap(([name, own]) => (own === id ? [name] : [])), ...new Set(beginnings.filter((b) => of(b).includes(id)).map((b) => b.job))],
    named: (name: string): string | undefined => known.get(name.toLowerCase()),
  };
}
export type Whose = ReturnType<typeof whose>;

/** The line `was: light, matter` in the head of a department's page. */
export const wasIn = (head: Record<string, string>): string[] => (head['was'] ?? '').split(',').map(slug).filter(Boolean);
