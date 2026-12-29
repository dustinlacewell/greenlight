/**
 * What the director is told of itself before all else. How to direct stands in greenlight's own page for it
 * (src/greenlight/template/director-agent.md): it is read there, never written a second time here.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const FILE = 'director-agent.md';
const TEMPLATE = join(import.meta.dirname, '..', '..', '..', 'src', 'greenlight', 'template', FILE);
const read = (path: string): string => { try { return readFileSync(path, 'utf8').replaceAll('\r\n', '\n'); } catch { return ''; } };

/** What stands below the line of that page. Pure. */
export const belowTheLine = (page: string): string => (/\n---\n([\s\S]*)$/.exec(page)?.[1] ?? page).trim();

/** What only this page needs said. Pure. */
export const ofThisPage = (patron: string, talk: string): string => `You are the director of this film, and you talk with its patron (${patron}) on the page "Director" of the film's own site. Each text you write is shown there as a message, as in any messenger.

- Write short messages, in plain words. Simple Markdown is shown. Name a page, a picture or a film by its path from the top of the production, in back quotes: \`studio/output/harbour/first-boat/tilt-2.mp4\`.
- Write when you have an answer, a result or a question. Say nothing between your steps: they see in one line what you do.
- They write while you work. Answer that first, in a sentence or two, then go on.
- So never keep the talk waiting. Makers always run in the background, and so does a command that takes longer than a minute. While makers work, end your turn: you are woken when one comes back.
- What needs their leave, yours or a maker's, stands on this page as a question with yes and no, over the box they write in. Never send them to another place for it, and do not remind them of it. A no is a no: do not try another way around it.
- What they say here about a film or a picture is a remark as anywhere else: write it down as you were told to.
- The whole talk stands in \`${talk}\`, one line of JSON for each message. The site writes it, you only read it.`;

export function instructions(root: string, patron: string, talk: string, template = TEMPLATE): string {
  // `greenlight init` asks for the page to be copied into the agent's instructions. Where that was done they are read by themselves.
  const own = [join(root, 'CLAUDE.md'), join(root, '.claude', 'CLAUDE.md')].map(read).join('\n');
  const how = belowTheLine(read(existsSync(join(root, FILE)) ? join(root, FILE) : template));
  const known = how && own.includes(how.split('\n')[0]);
  return [known ? '' : how, ofThisPage(patron, talk)].filter(Boolean).join('\n\n---\n\n');
}
