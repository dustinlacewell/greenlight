/** Two small copies of a production: its text pages, and a few bytes in the place of each film and picture its pages name. */
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { hearts, sentFiles } from './named.ts';
import { openProduction, SETTINGS, type Production } from '../../../core/production.ts';
import { filesBelow, isFile, matching, read } from '../../../core/store/files.ts';

const TEXT = ['.md', '.json', '.jsonl', '.py', '.txt', '.html', '.ts', '.js', ''];
const LARGE = 1 << 20;
/** Far enough back that everything a job changed since is new to git. */
const BEFORE = 30 * 86_400_000;

/** The production's own programs may reach outside of the copy, so these stand in for them. */
const OWN_PROGRAMS = { clock: { 'ITS OWN PROGRAM': `python -c "print('one'); print(' two ')"`, 'ONE THAT FAILS': `python -c 'raise SystemExit("it is broken")'` }, show: [] };

export function copyOf(source: Production, to: string, now: Date): Production {
  rmSync(to, { recursive: true, force: true });
  for (const name of textPages(source)) lay(join(source.root, name), join(to, name));
  for (const name of namedFiles(source)) stub(join(source.root, name), join(to, name), name);
  const settings = JSON.parse(read(source.config)) as Record<string, unknown>;
  writeFileSync(join(to, SETTINGS), JSON.stringify({ ...settings, also: OWN_PROGRAMS }, null, 1));
  remember(to, new Date(+now - BEFORE));
  return openProduction(to);
}

function textPages(p: Production): string[] {
  const { output, shared_output, cache, ...homes } = p.paths;
  const never = [output, shared_output, cache].filter(Boolean).map((home) => `${home}/`);
  const own = ['allowance.json', 'feed', 'news', 'begin'].map((name) => `${p.pages.own}/${name}`);
  const enter = (home: string) => (folder: string): boolean => !/(^|\/)(node_modules|__pycache__|\.git)$/.test(folder) && !never.some((n) => `${home}/${folder}/`.startsWith(n));
  const all = [...Object.values(homes).filter(Boolean), ...own].flatMap((home) => (isFile(join(p.root, home)) ? [home]
    : filesBelow(join(p.root, home), enter(home)).map((name) => `${home}/${name}`)));
  const found = [...new Set([...all, ...p.settings.find.also.flatMap((form) => matching(p.root, form))])];
  return found.filter((name) => TEXT.includes(extname(name).toLowerCase()) && statSync(join(p.root, name)).size < LARGE);
}
const namedFiles = (p: Production): string[] => [...new Set([...sentFiles(p), ...hearts(p)])].filter((name) => isFile(join(p.root, name)));

function lay(from: string, to: string): void {
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  sameTime(from, to);
}
function stub(from: string, to: string, words: string): void {
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, words);
  sameTime(from, to);
}
const sameTime = (from: string, to: string): void => { const { atime, mtime } = statSync(from); utimesSync(to, atime, mtime); };

/** Nobody's own settings of git change what is compared. */
function git(folder: string, words: string[], env: Record<string, string> = {}): void {
  const plain = ['user.name=both', 'user.email=both@example.com', 'core.autocrlf=false', 'core.safecrlf=false'].flatMap((one) => ['-c', one]);
  execFileSync('git', [...plain, ...words], { cwd: folder, env: { ...process.env, GIT_CONFIG_GLOBAL: '', GIT_CONFIG_NOSYSTEM: '1', ...env }, stdio: 'ignore' });
}
/** Both copies have the same past, so that `git diff` says the same in them. */
function remember(folder: string, at: Date): void {
  git(folder, ['init', '--quiet']);
  git(folder, ['add', '--all', '--force']); // also what the production's own .gitignore leaves out, or `restore` would take it away
  git(folder, ['commit', '--quiet', '--message', 'as it was'], { GIT_AUTHOR_DATE: at.toISOString(), GIT_COMMITTER_DATE: at.toISOString() });
}
/** The pages as they were copied. Only the indexes of `find` stay: to make them anew takes long. */
export function restore(folder: string): void {
  git(folder, ['reset', '--quiet', '--hard']);
  git(folder, ['clean', '--quiet', '-ffdx', '--exclude=find.*']);
}

/** Every file with its time and size, by its path; what git keeps for itself is left out. */
export function statesOf(folder: string): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (at: string): void => {
    for (const entry of readdirSync(join(folder, at), { withFileTypes: true })) {
      if (entry.name === '.git') continue;
      const name = at + entry.name;
      if (entry.isDirectory()) { walk(`${name}/`); continue; }
      const { mtimeMs, size } = statSync(join(folder, name));
      out.set(name, `${mtimeMs} ${size}`);
    }
  };
  walk('');
  return out;
}
