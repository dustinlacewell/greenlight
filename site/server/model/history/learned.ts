/** Which shot a look-back is about, who wrote it, and what the departments of one shot learned. Pure. */
import type { Begun } from '../../../../core/formats/begun.ts';
import { DIR, long } from '../../../shared/folders.ts';
import type { Changed, LearnedBy } from '../../../shared/history.ts';
import type { LookBack } from '../../read/lookback.ts';
import type { Departments } from './departments.ts';
import type { Places } from './places.ts';
import { cap } from './words-of-row.ts';

/** `begun`: where and with whom the job was begun; `works`: what the talk that wrote it worked on; `changed`: the changes that are on the disk. */
export interface Back { path: string; ts: number; back: LookBack; changed: Changed[]; begun?: Pick<Begun, 'place' | 'departments'>; works?: string[] }

/** A place is told from its scene down: the shot is the second. */
export const shotIn = (places: string[]): string | undefined => places[1];

function most(all: string[]): string | undefined {
  const times = (s: string) => all.filter((x) => x === s).length;
  return [...new Set(all)].sort((a, b) => times(b) - times(a))[0];
}

/** Where the job was begun says it; if that names only the scene, the shot of it the look-back names most; else what its talk worked on first. */
export function shotOf(places: Places, { begun, back, works = [] }: Pick<Back, 'begun' | 'back' | 'works'>): string | undefined {
  if (begun?.place === '-') return;
  const at = begun ? places.ofPath(`${DIR.areas}/${begun.place}`) : [];
  const shots = (paths: string[]) => paths.map(places.ofPath).filter((p) => !at.length || p[0] === at[0]).flatMap((p) => shotIn(p) ?? []);
  return shotIn(at) ?? most(shots(back.places)) ?? shots([works.map(long).find((w) => places.ofPath(w).length) ?? ''])[0];
}

/** The departments its job began with, else the one it names. */
export function writers(depts: Departments, { back, begun }: Pick<Back, 'back' | 'begun'>): string[] {
  const began = depts.inOrder((begun?.departments ?? []).flatMap((d) => depts.named(d) ?? []));
  return began.length ? began : [back.department, back.who, back.from].flatMap((w) => depts.ofVoice(w) ?? []).slice(0, 1);
}

function writer(depts: Departments, { back, begun }: Back): Pick<LearnedBy, 'who' | 'dept'> {
  const [dept] = writers(depts, { back, begun });
  if (dept) return { who: depts.nameOf(dept), dept };
  return { who: cap(back.who !== 'maker' ? back.who : /^([a-z][\w -]{2,24}), \d/.exec(back.from)?.[1] ?? 'a maker') };
}

/** One with neither a sentence nor a change says nothing to the patron. */
export function learnedOn(shot: string, backs: Back[], places: Places, depts: Departments): LearnedBy[] {
  const out: LearnedBy[] = [];
  const telling = backs.filter((b) => (b.back.learned || b.changed.length) && shotOf(places, b) === shot).sort((a, b) => b.ts - a.ts);
  for (const b of telling) {
    const by = writer(depts, b);
    const one = { path: b.path, ts: b.ts, said: b.back.learned ?? cap(b.back.what), changed: b.changed };
    const have = out.find((o) => o.who === by.who);
    if (have) have.backs.push(one); else out.push({ ...by, backs: [one] });
  }
  return out;
}
