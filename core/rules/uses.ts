/** What is made with what. The links between elements never form a ring (docs/formats/timeline.md). Pure. */

/** Is `to` reached from `from` by following what each is made with? A thing reaches itself. */
export function reaches(uses: ReadonlyMap<string, readonly string[]>, from: string, to: string): boolean {
  const seen = new Set<string>();
  const left = [from];
  while (left.length) {
    const next = left.pop()!;
    if (next === to) return true;
    if (seen.has(next)) continue;
    seen.add(next);
    left.push(...(uses.get(next) ?? []));
  }
  return false;
}

/** The links between elements that count, taken in the order they stand: an id that is not there is passed over, and so is a link that would close a ring. */
export function keptUses(elements: readonly { id: string; uses: readonly string[] }[]): Map<string, string[]> {
  const known = new Set(elements.map((e) => e.id));
  const kept = new Map<string, string[]>();
  for (const { id, uses } of elements) {
    for (const used of new Set(uses)) {
      if (known.has(used) && !reaches(kept, used, id)) kept.set(id, [...(kept.get(id) ?? []), used]);
    }
  }
  return kept;
}
