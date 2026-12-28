/** Which small picture is made next. Pure. */
export interface Wish {
  key: string;
  /** how many wait for it now */
  people: number;
  /** a running number: the greater, the later somebody asked */
  asked: number;
  /** made beforehand too, by the time of its film or picture */
  ahead?: number;
}

export const AT_ONCE = 3;

/** What a person waits for goes first, the newest asking before all; the rest is made one at a time while nobody waits. */
export function nextOf<W extends Wish>(row: readonly W[], running: readonly Wish[]): W | undefined {
  const waited = row.filter((w) => w.people > 0);
  if (waited.length) {
    return running.filter((w) => w.people > 0).length < AT_ONCE ? waited.reduce((a, b) => (b.asked > a.asked ? b : a)) : undefined;
  }
  return running.length || !row.length ? undefined : row.reduce((a, b) => ((b.ahead ?? 0) > (a.ahead ?? 0) ? b : a));
}

/** One that nobody waits for any more is dropped, unless it would be made beforehand anyway. */
export const stays = (w: Wish): boolean => w.people > 0 || w.ahead !== undefined;
