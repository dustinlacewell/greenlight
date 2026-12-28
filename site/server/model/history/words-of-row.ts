/** Small words a row is told with. Pure. */
import { sentence } from './rooms.ts';

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Camera, Sound, Light and 6 more": who spoke most comes first. */
export function voices(who: string[], most = 3): string {
  const count = new Map<string, number>();
  for (const w of who) count.set(cap(w), (count.get(cap(w)) ?? 0) + 1);
  const all = [...count].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  if (all.length <= most + 1) return all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}` : all[0] ?? '';
  return `${all.slice(0, most).join(', ')} and ${all.length - most} more`;
}

/** The title of a talk is "Harbour room: camera": the part they share, and the part that is its own. */
export function halves(title: string): { shared?: string; own: string } {
  const m = /^([^:]{3,40}):\s+(.+)$/.exec(title);
  return m ? { shared: m[1], own: cap(m[2]) } : { own: title };
}

/** So many of the parts as fit into a sentence. */
export function partsLine(parts: string[], most = 5): string {
  const some = parts.slice(0, most).join(', ');
  return parts.length > most ? `${some} and ${parts.length - most} more` : some;
}

export const short = (words: string): string => sentence(words, 220);
