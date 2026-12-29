/** Who calls on a part. Pure. */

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
