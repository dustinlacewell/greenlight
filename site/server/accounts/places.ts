/** The folder of an account: as it was typed, as it is kept, as it is shown, and the line that signs it in. Pure. */
import { isAbsolute, join, normalize } from 'node:path';

type Env = Record<string, string | undefined>;

/** Where Claude Code itself looks when nobody tells it anything: only to look whether it is there. It is never set: a folder that is set moves other files too. */
export const standardFolder = (env: Env, home: string): string => env['CLAUDE_CONFIG_DIR'] || join(home, '.claude');

/** Where Claude Code keeps what it learned while it worked in `workplace`: it names the folder after the path. */
export const memoryFolder = (accountFolder: string, workplace: string): string => join(accountFolder, 'projects', workplace.replace(/[^A-Za-z0-9]/g, '-'), 'memory');

/** Nothing where it is no whole path. */
export function cleaned(typed: string, home: string): string | undefined {
  const bare = typed.trim().replace(/^(["'])(.*)\1$/, '$2').trim();
  if (!bare || /[\0-\x1f"]/.test(bare)) return undefined;
  const whole = normalize(/^~(?=$|[\\/])/.test(bare) ? join(home, bare.slice(1)) : bare);
  return isAbsolute(whole) ? whole.replace(/(?<=[^\\/:])[\\/]+$/, '') : undefined;
}
const plain = (path: string, system: string) => { const one = path.replaceAll('\\', '/'); return system === 'win32' ? one.toLowerCase() : one; };
export const samePlace = (a: string, b: string, system: string = process.platform): boolean => plain(a, system) === plain(b, system);

export function shown(folder: string, home: string, system: string = process.platform): string {
  const [one, top] = [plain(folder, system), plain(home, system)];
  return one === top || one.startsWith(`${top}/`) ? `~${folder.slice(home.length).replaceAll('\\', '/')}` : folder.replaceAll('\\', '/');
}

/** What the patron runs in a terminal of their own. Without a folder: the standard login. On Windows it does the same in either shell. */
export function signInLine(folder?: string, system: string = process.platform): string {
  if (!folder) return 'claude auth login';
  return system === 'win32' ? `cmd /c "set CLAUDE_CONFIG_DIR=${folder}&& claude auth login"` : `CLAUDE_CONFIG_DIR='${folder.replaceAll("'", "'\\''")}' claude auth login`;
}
