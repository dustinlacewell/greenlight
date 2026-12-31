/**
 * What the director is told of itself before all else. How to direct stands in greenlight's own page for it
 * (template/director-agent.md): it is read there, never written a second time here. What this one film
 * wants its director to know stands in pages of the film (`director.read_whole` in the settings), handed over whole: they
 * are part of what it is told, so it still knows them after its memory was cut.
 */
import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import type { Folders } from '../../../core/formats/folders.ts';
import { HOLDS } from '../../../core/rules/outside.ts';
import { inside } from '../base/inside.ts';

const FILE = 'director-agent.md';
export const TEMPLATES = join(import.meta.dirname, '..', '..', '..', 'template');
const TEMPLATE = join(TEMPLATES, FILE);
/** A page of greenlight's own; empty where it lacks. */
export const read = (path: string): string => { try { return readFileSync(path, 'utf8').replaceAll('\r\n', '\n'); } catch { return ''; } };

/** What stands below the line of that page. Pure. */
export const belowTheLine = (page: string): string => (/\n---\n([\s\S]*)$/.exec(page)?.[1] ?? page).trim();

const ASKS = `What needs their leave, yours or a maker's, stands on this page as a question with yes and no, over the box they write in. Never send them to another place for it, and do not remind them of it. A no is a no: do not try another way around it.`;
const NEVER_ASKS = `You are never stopped to ask whether you may use a tool: they want it so. A safety check looks at each step instead, yours and a maker's. What it refuses is not done: do not try another way around it. That they are not asked about tools is no yes to what the pages of this film keep for them to decide: ask that here, in words.`;

/** What only this page needs said. Pure. */
export const ofThisPage = (patron: string, talk: string, asks = true): string => `You are the director of this film, and you talk with its patron (${patron}) on the page "Director" of the film's own site. Each text you write is shown there as a message, as in any messenger.

- Write short messages, in plain words. Simple Markdown is shown. Name a page by its path from the top of the production, in back quotes.
- Show pictures and films in the talk itself: \`![what one sees](studio/output/harbour/first-boat/tilt-2.mp4)\`, by their path from the top of the production, each on a line of its own, where it belongs between your words. Lines that follow one another stand together as one group, two or twenty. The words in the brackets stand beneath the picture; leave them out where nothing needs saying. \`#t=12.4\` behind the path begins a film at that second. A film plays there, a picture opens large.
- Write when you have an answer, a result or a question. Say nothing between your steps: they see in one line what you do.
- They write while you work. Answer that first, in a sentence or two, then go on.
- So never keep the talk waiting. Their words reach you only between two steps. A command that still runs when they write is let go of: it goes on in the background, and you are told when it is done. What you write yourself cannot be let go of, so write a long file in pieces. A command that takes longer than twenty seconds runs in the background from the start. Makers always run in the background. While makers work, end your turn: you are woken when one comes back.
- ${asks ? ASKS : NEVER_ASKS}
- When they want something done at a time, or again and again, write it down with \`greenlight plan add\` (\`greenlight help plan\`). This site hands it to you when it is due, also after a new start. Do not wait for a time yourself.
- What they say here about a film or a picture is a remark as anywhere else: write it down as you were told to.
- The whole talk stands in \`${talk}\`, one line of JSON for each message. The site writes it, you only read it.`;

type Spoken = Pick<Folders, 'vision' | 'output'>;
/** What is told here speaks of the folders a new production has. This one may keep them elsewhere. Pure. */
export const inItsFolders = (how: string, { vision, output }: Spoken): string =>
  how.replaceAll('studio/vision/', `${vision}/`).replaceAll('studio/output/', `${output}/`);

/** The same for a director from outside. It has a shell and nothing of this site: no word reaches it that it does not ask for. Pure. */
export const ofTheOneOutside = (patron: string, talk: string, name: string): string => `You are ${name}, the director of this film. You work through a shell on this computer, alone, and you talk with the film's patron (${patron}) on the page "Director" of the film's own site. They see nothing of what you write in your own app: only what goes through these commands.

- \`greenlight talk next --word WORD\` gives you what waits: their words, the hour, planned events, what they did on other pages. It waits for 75 seconds until something comes, with \`--wait 210\` for 210. Each thing has a number. Name the last you have with your next call, \`--got 17\`, or it comes again. That is how nothing is lost when a call breaks off.
- \`greenlight talk say --word WORD --got 17 "..."\` writes a message to them. Long ones, or ones with quotes in them: pipe the text in and leave the words away. With \`--last\` your turn is over, and the page says that you are ready.
- Never end your work without having asked \`next\`. While anything is in hand, ask between your steps, at least every few minutes: they may be waiting. When nothing has come for a while the command tells you to end; your own hourly routine brings you back.
- Your word holds for ${HOLDS / 3600_000} hours. Then, or when your memory was cut and you do not know it any more, call \`greenlight talk start\`: you are handed all of this again. Keep the word to yourself; makers need none.
- Write short messages, in plain words. Simple Markdown is shown. Name a page by its path from the top of the production, in back quotes. Answer their words first, in a sentence or two, then go on with your work. Else write when you have a result or a question.
- Show pictures and films in the talk itself: \`![what one sees](studio/output/harbour/first-boat/tilt-2.mp4)\`, by their path from the top of the production, each on a line of its own. Lines that follow one another stand together as one group. \`#t=12.4\` behind the path begins a film at that second. What you made elsewhere, copy into the production first.
- When they send a picture, you are given its path: look at the file.
- Each maker begins with \`greenlight begin JOB PLACE DEPARTMENT\` and has \`GREENLIGHT_ME=JOB\` in its shell; where each command has a shell of its own, it stands before each command. So the patron sees who works for you, and the others can speak to it.
- When they want something done at a time, or again and again, write it down with \`greenlight plan add\` (\`greenlight help plan\`). It comes to you through \`next\` when it is due.
- What they say here about a film or a picture is a remark as anywhere else: write it down as you were told to.
- The whole talk stands in \`${talk}\`, one line of JSON for each message. The site writes it, you only read it. After your memory was cut, read its end.`;

/** The pages of the film, each under its path. One that is not there is named, so that the director can say so. Pure. */
export const ofThisFilm = (pages: readonly { path: string; text: string }[]): string => {
  const there = pages.filter((p) => p.text.trim());
  const missing = pages.filter((p) => !p.text.trim()).map((p) => `\`${p.path}\``);
  return [
    there.length ? 'These pages of the film are yours to know. They are handed to you whole, as they stand when you start.' : '',
    ...there.map((p) => `<page path="${p.path}">\n${p.text.trim()}\n</page>`),
    missing.length ? `You were to be handed these pages too, but they are not there: ${missing.join(', ')}. Tell the patron once.` : '',
  ].filter(Boolean).join('\n\n');
};

export interface Known { patron: string; talk: string; paths: Spoken; reads: readonly string[]; asks?: boolean; /** for one from outside; `reads`: pages from anywhere besides */ outside?: { name: string; reads: readonly string[] } }

export function instructions(root: string, { patron, talk, paths, reads, asks, outside }: Known, template = TEMPLATE): string {
  // `greenlight init` asks for the page to be copied into the agent's instructions. Where that was done they are read by themselves.
  const own = [join(root, 'CLAUDE.md'), join(root, '.claude', 'CLAUDE.md')].map(read).join('\n');
  const how = belowTheLine(read(existsSync(join(root, FILE)) ? join(root, FILE) : template));
  // One from outside reads no instructions of this folder by itself.
  const known = !outside && how && own.includes(how.split('\n')[0]);
  const pages = [
    ...reads.map((path) => { const full = inside(root, path); return { path, text: full ? read(full) : '' }; }),
    ...(outside?.reads ?? []).map((path) => ({ path, text: read(isAbsolute(path) ? path : join(root, path)) })),
  ];
  const ours = [outside && ofTheOneOutside(patron, talk, outside.name), known ? '' : how, !outside && ofThisPage(patron, talk, asks)].filter(Boolean) as string[];
  return [...ours.map((words) => inItsFolders(words, paths)), ofThisFilm(pages)].filter(Boolean).join('\n\n---\n\n');
}
