/** The page beside what the patron brought: the words, the day, and the link where it is one. Pure. */
import type { Use } from '../../shared/types.ts';
import { frontMatter } from '../../../core/formats/pages.ts';
import { stamp } from '../../../core/formats/times.ts';

/** `- used: words, day`: the day is what stands after the last comma, when it holds a digit. */
const use = (line: string): Use => {
  const [, words, day] = /^(.*),\s*([^,]*\d[^,]*)$/.exec(line.trim()) ?? [];
  return words ? { words: words.trim(), day: day.trim() } : { words: line.trim() };
};

/** Only a web address is ever shown as one. */
export const webAddress = (text: string): string | undefined => {
  try {
    const url = new URL(text);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined;
  } catch { return undefined; }
};

export function readReference(text: string): { about?: string; line: string; ts: number; link?: string; dropped?: boolean; used?: Use[] } | undefined {
  const { head, body } = frontMatter(text);
  if (!/patron/.test(head['from'] ?? '')) return;
  const said = (name: string) => new RegExp(`^- ${name}: (.+)$`, 'm').exec(body)?.[1];
  const ts = stamp(said('day') ?? head['from'] ?? '');
  const used = [...body.matchAll(/^- used:[ \t]*(\S.*)$/gm)].map((m) => use(m[1]));
  return {
    about: /\(([\w-]+(?:\/[\w-]+)?)\)$/.exec(said('for') ?? '')?.[1],
    line: head['what'] ?? '', ts: Number.isNaN(ts) ? 0 : ts, link: webAddress(said('link') ?? ''),
    ...(said('dropped') ? { dropped: true } : {}), ...(used.length ? { used } : {}),
  };
}
