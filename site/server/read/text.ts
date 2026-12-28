/** Small pure helpers every reader uses. */
export const unix = (text: string): string => text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

export function frontMatter(text: string): { head: Record<string, string>; body: string } {
  const t = unix(text);
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(t);
  if (!m) return { head: {}, body: t };
  const head: Record<string, string> = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) head[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { head, body: t.slice(m[0].length) };
}

/** "2026-12-26 16:05", "2026-12-26" or "12-26 16:05" (year of `now`) as local time. NaN if it is none. */
export function stamp(text: string, now: Date = new Date()): number {
  const m = /(?:(\d{4})-)?(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?/.exec(text);
  if (!m) return NaN;
  const at = (year: number) => new Date(year, +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)).getTime();
  if (m[1]) return at(+m[1]);
  const t = at(now.getFullYear());
  return t > now.getTime() + 86_400_000 ? at(now.getFullYear() - 1) : t;
}

export const flat = (text: string): string => text.replace(/\s+/g, ' ').trim();

export function slug(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/\d{4,}/g, '').replace(/^-+|-+$/g, '').slice(0, 40);
}

export interface Read<T> { items: T[]; bad: string[] }
