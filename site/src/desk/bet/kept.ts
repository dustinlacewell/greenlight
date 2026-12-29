/** Which choices this tab saw without their bet told, and which opened ones were put away. Kept while the page renews itself. */
const read = (key: string): Set<string> => {
  try { return new Set(JSON.parse(sessionStorage.getItem(key) ?? '[]') as string[]); } catch { return new Set(); }
};
const keep = (key: string, set: Set<string>) => {
  try { sessionStorage.setItem(key, JSON.stringify([...set])); } catch { /* then it lasts as long as the page */ }
};

export const waited = read('greenlight.bets.waited');
export const shut = read('greenlight.bets.shut');

export function wait(keys: string[]): void {
  for (const k of keys) waited.add(k);
  keep('greenlight.bets.waited', waited);
}

export function putAway(key: string): void {
  shut.add(key);
  keep('greenlight.bets.shut', shut);
}
