/** A message as it stands on the page: its words, and between them what it shows, each where the director put it. Pure. */
import { mediaPath, takenOut, type Shown } from '../../shared/embeds.ts';

export type Part = { is: 'text'; text: string } | { is: 'shown'; of: Shown[] };

/** so many can be shown by one message, and so many more that are only named in it */
const MOST = 24;
const MOST_NAMED = 6;
const CODE = /`([^`\n]+)`/g;
const keyOf = ({ file, at }: Shown) => `${file}#${at ?? ''}`;

/** The pictures, films and sounds a message names in back quotes. */
export const namedIn = (words: string): string[] => [...new Set([...words.matchAll(CODE)].flatMap((m) => mediaPath(m[1]) ?? []))];

/** A line of nothing but such names is meant to be seen there. */
function onlyNames(line: string): Shown[] {
  const names = namedIn(line);
  return names.length && !line.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').replace(CODE, (all, path) => (mediaPath(path) ? '' : all)).replace(/[\s,;]/g, '') ? names.map((file) => ({ file })) : [];
}

export function partsOf(words: string): Part[] {
  const parts: Part[] = [];
  const seen = new Set<string>();
  const say = (line: string) => {
    const last = parts.at(-1);
    if (last?.is === 'text') last.text += `\n${line}`;
    // An empty line between two pictures does not part them.
    else if (line.trim()) parts.push({ is: 'text', text: line });
  };
  const show = (all: Shown[]) => {
    const of = all.filter((s) => seen.size < MOST && !seen.has(keyOf(s)) && !!seen.add(keyOf(s)));
    const last = parts.at(-1);
    if (!of.length) return;
    if (last?.is === 'shown') last.of.push(...of);
    else parts.push({ is: 'shown', of });
  };
  let code = false;
  const spoken: string[] = [];
  for (const line of words.split('\n')) {
    const fence = line.startsWith('```');
    if (fence) code = !code;
    if (fence || code) { say(line); continue; }
    const alone = onlyNames(line);
    if (alone.length) { show(alone); continue; }
    const { words: rest, shown } = takenOut(line);
    if (rest.trim() || !shown.length) say(rest);
    spoken.push(rest);
    show(shown);
  }
  const there = new Set([...seen].map((k) => k.slice(0, k.lastIndexOf('#'))));
  show(namedIn(spoken.join('\n')).filter((f) => !there.has(f)).slice(0, MOST_NAMED).map((file) => ({ file })));
  return parts.map((p) => (p.is === 'text' ? { ...p, text: p.text.trim() } : p));
}

/** All a message shows, in its order. */
export const shownIn = (parts: Part[]): string[] => parts.flatMap((p) => (p.is === 'shown' ? p.of.map((s) => s.file) : []));
