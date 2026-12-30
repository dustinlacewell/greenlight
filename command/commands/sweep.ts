import { readdirSync, rmdirSync, statSync, unlinkSync, type Dirent } from 'node:fs';
import { join } from 'node:path';
import { isGroup, jsonOf } from '../../core/formats/json.ts';
import { fixed } from '../../core/formats/numbers.ts';
import { top } from '../../core/formats/pages.ts';
import { pattern } from '../../core/formats/patterns.ts';
import { escaped } from '../../core/formats/text.ts';
import { clockText } from '../../core/formats/times.ts';
import { at, page, type Production } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { whyItStays } from '../../core/rules/sweep.ts';
import { appendLine } from '../../core/store/append.ts';
import { matching, mtime, sizeOf } from '../../core/store/files.ts';
import { changePage, TEXT } from '../../core/store/page.ts';
import { flag } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { wordsOf } from '../programs.ts';
import { hearts } from '../waiting.ts';

const about = `    greenlight sweep              what may go, and what stays for which reason
    greenlight sweep --do         remove it

Only files in the \`cache\` folder, older than \`sweep.days\`, that git does not keep, that nobody gave a heart, that no page names,
and that do not lie in the owner's film.
Links are never followed. What was removed is written into departments/production/open/swept.md.`;

const TITLE = top('what was cleaned away, and when', 'raw', 'computed', 'written by greenlight sweep', 'Swept');
const DAY = 86400;

export default command({
  about,
  takes: { do: flag() },
  async run(desk, args) {
    const { production: p, say } = desk;
    const { mayGo, stays } = sortScratch(desk);
    const size = `${fixed(mayGo.reduce((sum, file) => sum + sizeOf(file), 0) / 1e6, 1)} MB`;
    for (const [reason, count] of [...stays].sort((a, b) => b[1] - a[1])) say(`${count} files stay: ${reason}`);
    say(`${mayGo.length} files may go, ${size}`);
    if (!args.do || !mayGo.length) return;
    const gone = mayGo.filter(remove).length;
    removeEmptyFolders(at(p, p.paths.cache));
    await writeDown(desk, `${gone} files, ${size}`);
    say(`${gone} removed`);
  },
});

/** `mayGo`: whole paths. `stays`: how many files stay, by the first reason of each. */
function sortScratch(desk: Desk): { mayGo: string[]; stays: Map<string, number> } {
  const { production: p, now } = desk;
  const kept = {
    days: p.settings.sweep.days, tracked: keptByGit(desk), named: new Set([...namedByPages(p), ...inTheFilm(p)]),
    loved: new Set(hearts(p).flatMap((h) => [h.file, h.copy ?? h.file])),
  };
  const seconds = now().getTime() / 1000;
  const mayGo: string[] = [];
  const stays = new Map<string, number>();
  for (const name of scratch(p)) {
    const file = at(p, name);
    const [reason] = whyItStays(name, (seconds - mtime(file)) / DAY, kept);
    if (reason) stays.set(reason, (stays.get(reason) ?? 0) + 1);
    else mayGo.push(file);
  }
  return { mayGo, stays };
}

/** What a folder holds. A link is neither a file nor a folder here, so none is ever followed. */
function held(folder: string): Dirent[] {
  try { return readdirSync(folder, { withFileTypes: true }); } catch { return []; }
}
const asHere = (name: string): string => (process.platform === 'win32' ? name.toLowerCase() : name);

/** Every file of the cache, from the top of the production; never our own state. */
function scratch(p: Production, folder: string = p.paths.cache): string[] {
  const inside = held(at(p, folder));
  return [
    ...inside.filter((one) => one.isFile()).map((one) => `${folder}/${one.name}`),
    ...inside.filter((one) => one.isDirectory() && asHere(`${folder}/${one.name}`) !== asHere(p.pages.own)).flatMap((one) => scratch(p, `${folder}/${one.name}`)),
  ];
}

function keptByGit({ production: p, run }: Desk): Set<string> {
  const done = run('git', ['-C', p.root, 'ls-files', '-z']);
  return new Set(done?.status === 0 ? wordsOf(done.stdout).split('\0').filter(Boolean) : []);
}

/** Every path below the cache that a page of the production writes down. */
function namedByPages(p: Production): string[] {
  const form = pattern(String.raw`${escaped(p.paths.cache)}/[\w./-]*[\w-]`, 'g');
  const { vision, departments, areas, verdicts, stock, knowledge } = p.paths;
  return [vision, departments, areas, verdicts, stock, knowledge]
    .flatMap((home) => matching(at(p, home), '**/*.md').flatMap((file) => page(p, `${home}/${file}`).match(form) ?? []));
}

/** The versions of shots the owner chose, in cut.json. A broken one stops the sweep: nobody knows what it names. */
function inTheFilm(p: Production): string[] {
  const text = page(p, p.pages.cut);
  const cut = text ? jsonOf(text) : {};
  const stands = isGroup(cut) ? ('stands' in cut ? cut.stands : {}) : undefined;
  const chosen = isGroup(stands) ? Object.values(stands) : [undefined];
  if (!chosen.every((file) => typeof file === 'string')) {
    throw new Refused(`${p.pages.cut} cannot be read, so nobody knows what the film names. Look at it: nothing was removed.`);
  }
  return chosen;
}

/** False: it stays for this time. Somebody has it open, or it is read only, which Windows takes as a no and Node does not. */
function remove(file: string): boolean {
  try {
    if (process.platform === 'win32' && !(statSync(file).mode & 0o200)) return false;
    unlinkSync(file);
    return true;
  } catch { return false; }
}

/** Empty folders go too; one that still holds something stays, and so does a link. */
function removeEmptyFolders(folder: string): void {
  for (const one of held(folder).filter((entry) => entry.isDirectory())) {
    const below = join(folder, one.name);
    removeEmptyFolders(below);
    try { rmdirSync(below); } catch { /* it holds something */ }
  }
}

async function writeDown({ production: p, now }: Desk, what: string): Promise<void> {
  const full = at(p, p.pages.swept);
  await changePage(full, TEXT, (text) => text || TITLE);
  appendLine(full, `- ${clockText(now())}: ${what}`);
}
