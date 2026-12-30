/** Which file a command starts, looked up as a shell would, and how Node must be told to start it. */
import { accessSync, constants, statSync } from 'node:fs';
import { delimiter, extname, join, resolve } from 'node:path';

type Env = Record<string, string | undefined>;
const WINDOWS = process.platform === 'win32';

/** On Windows the names in the environment have no fixed case. */
export const valueOf = (env: Env, name: string): string | undefined => env[name] ?? (WINDOWS ? env[Object.keys(env).find((key) => key.toUpperCase() === name) ?? name] : undefined);

/** Its whole path, or nothing. `folder`: where the caller stands. */
export function which(name: string, env: Env, folder: string): string | undefined {
  const endings = WINDOWS ? (valueOf(env, 'PATHEXT') || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean) : [''];
  const forms = WINDOWS && endings.some((e) => e.toLowerCase() === extname(name).toLowerCase()) ? [name] : endings.map((ending) => name + ending);
  const places = /[\\/]/.test(name) ? [folder] : [...(WINDOWS ? [folder] : []), ...(valueOf(env, 'PATH') ?? '').split(delimiter).filter(Boolean)];
  return places.flatMap((place) => forms.map((form) => resolve(folder, place, form))).find(canRun);
}
function canRun(path: string): boolean {
  try { accessSync(path, WINDOWS ? constants.F_OK : constants.X_OK); return statSync(path).isFile(); } catch { return false; }
}

export interface Start { program: string; args: string[]; /** the words are already as Windows wants them */ verbatim: boolean }
/** A batch file is read by cmd.exe, which gives its own meaning to some signs: each of them gets a `^`. */
export function startOf(program: string, args: string[], env: Env): Start {
  if (!WINDOWS || !/\.(cmd|bat)$/i.test(program)) return { program, args, verbatim: false };
  const line = [safe(program), ...args.map((arg) => safe(quoted(arg)))].join(' ');
  return { program: valueOf(env, 'COMSPEC') || join(valueOf(env, 'SYSTEMROOT') ?? 'C:\\Windows', 'System32', 'cmd.exe'), args: ['/d', '/s', '/c', `"${line}"`], verbatim: true };
}
export const quoted = (arg: string): string => `"${arg.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\*)$/, '$1$1')}"`;
const safe = (text: string): string => text.replace(/[()\][%!^"`<>&|;, *?]/g, '^$&');
