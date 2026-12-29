/** Whose is it? A picture, a talk, a word of theirs and a row of the board each find the effort they belong to. Pure. */
import { short } from '../../shared/folders.ts';
import type { BoardRow, Entry } from '../../shared/types.ts';
import type { RawEffort } from '../read/efforts.ts';
import { worked, type TalkRow } from './studio-talks.ts';
import { tokens } from './right-now-words.ts';

export interface Thing { id: string; where: string[] }

interface Claim { effort: string; own: boolean; depth: number; holds: (path: string) => boolean }

const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function claim(effort: string, place: string, own: boolean): Claim {
  const [at, rest] = short(place).split('*', 2);
  if (rest === undefined) return { effort, own, depth: at.length, holds: (p) => p === at || p.startsWith(`${at}/`) };
  const form = new RegExp(`^${escaped(short(place)).replace(/\\\*/g, '[^/]*')}(/|$)`, 'i');
  return { effort, own, depth: at.length, holds: (p) => form.test(p) };
}

/** The words an effort is known by: every word of its id, or the one folder it lives in. */
const calls = (e: RawEffort): string[][] =>
  [[...new Set(e.id.toLowerCase().split('-').flatMap(tokensOf))], ...e.where.filter((w) => !w.includes('/')).map(tokensOf)].filter((c) => c.length);
const QUIET = /^(the|a|an|of|and|in)$/;
function tokensOf(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !QUIET.test(w)).map((w) => (w.length > 3 ? w.replace(/s$/, '') : w));
}

export function joiner(efforts: RawEffort[], things: Thing[]) {
  const claims = efforts.flatMap((e) => [
    ...e.where.map((w) => claim(e.id, w, true)),
    ...e.shots.flatMap((s) => things.find((t) => t.id === s)?.where ?? []).map((w) => claim(e.id, w, false)),
  ]).sort((a, b) => b.depth - a.depth || +b.own - +a.own);
  const inTheMakingFirst = [...efforts].sort((a, b) => +(b.state === 'working') - +(a.state === 'working'));
  const ofFile = (path: string): string | undefined => claims.find((c) => c.holds(short(path)))?.effort;
  const ofShots = (ids: string[]): string | undefined => efforts.find((e) => e.shots.some((s) => ids.includes(s)))?.id;
  /** The effort whose whole name is said there; of two, the one of more words, then the one in the making. */
  const named = (text: string): string | undefined => {
    const said = new Set(tokensOf(text));
    let top: { id: string; n: number } | undefined;
    for (const e of inTheMakingFirst) for (const c of calls(e)) if (c.every((w) => said.has(w)) && c.length > (top?.n ?? 0)) top = { id: e.id, n: c.length };
    return top?.id;
  };
  /** The effort in the making that says of itself what the row says: three words of it at least, and no other as many. */
  const alike = (text: string): string | undefined => {
    const words = tokens(text);
    const near = efforts.filter((e) => e.state === 'working').map((e) => { const own = tokens(`${e.name} ${e.now}`); return { id: e.id, n: words.filter((w) => own.includes(w)).length }; }).sort((a, b) => b.n - a.n);
    return near[0]?.n >= 3 && near[0].n > (near[1]?.n ?? 0) ? near[0].id : undefined;
  };
  const inHand = (id?: string) => efforts.find((e) => e.id === id && e.state === 'working')?.id;
  const ofTalk = (row: Pick<TalkRow, 'title' | 'works'>): string | undefined =>
    named(row.title) ?? worked(row as TalkRow).map((w) => ofFile(w)).find(Boolean) ?? (row.works[0] && ofFile(row.works[0])) ?? undefined;
  const ofAny = (path?: string) => (path ? ofFile(path) : undefined);
  return {
    ofFile, ofTalk, ofShots, named,
    /** Their words name it themselves (`On "The long quay": …`), or lie on a file or a shot of it. */
    ofEntry: (e: Entry): string | undefined => {
      const head = /^On "([^"]+)"(?:: |$)/.exec(e.body)?.[1];
      return (head && efforts.find((x) => x.name.replace(/"/g, "'") === head)?.id)
        ?? (e.note?.on ? efforts.find((x) => x.where.includes(e.note!.on!))?.id : undefined)
        ?? ofAny(e.file ?? e.note?.file ?? e.note?.files?.[0]) ?? ofShots(e.links);
    },
    /** A row that names its place belongs there; else its words tell. */
    ofHand: (row: Pick<BoardRow, 'who' | 'due' | 'scene'>, talk?: TalkRow): string | undefined =>
      (row.scene.includes('/') ? ofFile(`areas/${row.scene}`) : undefined) ?? named(row.who) ?? inHand(named(row.due)) ?? (talk && ofTalk(talk)) ?? named(row.due) ?? alike(row.due) ?? efforts.find((e) => tokens(row.who).some((w) => tokens(e.name).includes(w)))?.id,
  };
}
export type Joiner = ReturnType<typeof joiner>;
