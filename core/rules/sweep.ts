/** What may be cleaned away: the production's own scratch files, never anything somebody could miss. Pure. */

/** `days`: younger files stay. `tracked`, `loved`: names of files. `named`: files and folders that pages name. */
export interface Kept { days: number; tracked: ReadonlySet<string>; loved: ReadonlySet<string>; named: Iterable<string> }
/** Why this file stays; empty when it may go. */
export const whyItStays = (name: string, ageDays: number, { days, tracked, loved, named }: Kept): string[] => [
  ...(ageDays < days ? [`younger than ${days} days`] : []), ...(tracked.has(name) ? ['git keeps it'] : []), ...(loved.has(name) ? ['the patron loves it'] : []),
  ...([...named].some((n) => name === n || name.startsWith(`${n.replace(/\/+$/, '')}/`)) ? ['a page names it'] : []),
];
