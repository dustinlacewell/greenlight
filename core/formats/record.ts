/**
 * The talks between a director and the makers, out of a session's lines (docs/formats/record.md). A session is what Claude
 * Code keeps of a conversation: one JSON object a line. Another harness needs a reader of its own that gives the same `Talk`s. Pure.
 */
import { isGroup } from './json.ts';
import { every, pattern } from './patterns.ts';
import { escaped, strip } from './text.ts';
import { clockText, dayText } from './times.ts';

export interface Turn { at: Date; who: 'director' | 'maker'; words: string }
export interface Talk { title: string; model: string; said: Turn[] }
export interface Entry { page: string; title: string; model: string; start: string; last: string; turns: number; works: string[] }

const MASKS: [RegExp, string][] = [
  [pattern(String.raw`\b(?:sk|pk|ghp|gho|xox[abp]|key)[-_][\w-]{12,}`, 'g'), '(a code)'],
  [pattern(String.raw`\b[0-9a-fA-F]{32,}\b`, 'g'), '(a code)'],
  [pattern(String.raw`\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b`, 'g'), '(a code)'],
  [pattern(String.raw`\b(?=[\w-]*\d)(?=[\w-]*[A-Z])(?=[\w-]*[a-z])[\w-]{40,}\b`, 'g'), '(a code)'],
  [pattern(String.raw`[\w.+-]+@[\w-]+(?:\.[\w-]+)+`, 'g'), '(an address)'],
  [pattern(String.raw`(?:[A-Za-z]:[\\/]|/[a-z]/)Users[\\/][^\\/\s\`"']+|/home/[^/\s\`"']+|/Users/[^/\s\`"']+`, 'g'), '(home)'],
];
export const masked = (text: string): string => MASKS.reduce((said, [form, word]) => said.replace(form, word), text);

type Loose = Record<string, unknown>;
const text = (v: unknown, or = ''): string => (typeof v === 'string' ? v : or);
const blocksOf = (content: unknown): Loose[] => (Array.isArray(content) ? content.filter(isGroup) : [{ type: 'text', text: content }]);
const textOf = (content: unknown): string => blocksOf(content ?? []).filter((b) => b.type === 'text').map((b) => text(b.text)).join('\n');
const WRAPPING = /^\[Subagent hand-back\][^]*?The report follows:\s*/;
const unwrapped = (words: string): string =>
  strip(strip(words).replace(WRAPPING, '').split('\n').map((line) => (line.startsWith('  ') ? line.slice(2) : line)).join('\n'));

/** Every talk of one session, in the order they began. `lines`: what each line of it says. */
export function talks(lines: Iterable<unknown>): Talk[] {
  const asked = new Map<unknown, { at: Date; given: Loose }>();
  const found = new Map<unknown, Talk>();
  const seen = new Set<string>();
  for (const line of lines) {
    if (!isGroup(line) || !isGroup(line.message) || line.isSidechain || !line.message.content || !line.timestamp) continue;
    const at = new Date(text(line.timestamp));
    for (const block of blocksOf(line.message.content)) {
      const given = isGroup(block.input) ? block.input : {};
      const brief = asked.get(block.tool_use_id);
      if (block.type === 'tool_use' && (block.name === 'Agent' || block.name === 'Task')) asked.set(block.id, { at, given });
      else if (block.type === 'tool_result' && brief) {
        const maker = pattern(String.raw`agentId: (\w+)`).exec(textOf(block.content))?.[1];
        if (!maker) continue;
        asked.delete(block.tool_use_id);
        found.set(maker, { title: text(brief.given.description, 'A job'), model: text(brief.given.model), said: [{ at: brief.at, who: 'director', words: text(brief.given.prompt) }] });
      } else if (block.type === 'tool_use' && block.name === 'SendMessage') found.get(given.to)?.said.push({ at, who: 'director', words: text(given.message) });
      else if (block.type === 'text' && line.type === 'user') {
        for (const [, who, said] of every(/<agent-message from="(\w+)">\s*([^]*?)<\/agent-message>/g, text(block.text))) {
          const words = unwrapped(said);
          if (!found.has(who) || seen.has(`${who} ${words}`)) continue;
          seen.add(`${who} ${words}`);
          found.get(who)!.said.push({ at, who: 'maker', words });
        }
      }
    }
  }
  return [...found.values()];
}

const time = (at: Date) => clockText(at).slice(11);
/** One turn as a talk's page has it, its time of day alone. */
export interface PageTurn { hour: string; who: Turn['who']; text: string }
/** A talk's page read again: `## 19:17 The director` starts a turn. Headings inside what was said stay words. `body`: the page below its head. */
export function pageTurns(body: string): PageTurn[] {
  const cut = body.split(/^## (\d\d:\d\d) The (director|maker)[ \t]*$/m);
  const out: PageTurn[] = [];
  for (let i = 1; i + 2 < cut.length; i += 3) out.push({ hour: cut[i], who: cut[i + 1] as PageTurn['who'], text: cut[i + 2].trim() });
  return out;
}

export function pageName({ title, said: [first] }: Talk): string {
  const slug = masked(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'a-job';
  return `${dayText(first.at)}/${time(first.at).replace(':', '')}-${slug}.md`;
}
export function talkPage(talk: Talk): string {
  const title = masked(talk.title);
  const said = talk.said.map((t) => `\n## ${time(t.at)} ${t.who === 'director' ? 'The director' : 'The maker'}\n\n${masked(strip(t.words))}\n`).join('');
  return `---\nwhat: the whole talk between the director and a maker: ${title}\nstate: raw\nbasis: recorded\nfrom: written by greenlight record, word for word\n---\n# ${title}\n${said}`;
}

/** The pieces and departments named most often. */
export function worksIn(words: string, names: readonly string[]): string[] {
  const counts = names.map((name) => ({ name, count: every(pattern(String.raw`(?<![\w/-])${escaped(name)}(?![\w-])`, 'g'), words).length }));
  return counts.sort((a, b) => b.count - a.count).slice(0, 6).filter((c) => c.count).map((c) => c.name);
}
export const entryOf = (talk: Talk, page: string, names: readonly string[]): Entry => ({
  page, title: masked(talk.title), model: talk.model, start: clockText(talk.said[0].at), last: clockText(talk.said.at(-1)!.at), turns: talk.said.length, works: worksIn(talk.said[0].words, names),
});
