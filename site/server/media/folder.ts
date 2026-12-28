/** Shows a file in this machine's own file browser (Explorer, Finder), with the file marked. */
import { spawn } from 'node:child_process';
import { dirname } from 'node:path';

export interface Command { program: string; args: string[]; /** Windows: the words go through as they stand, quotes and all */ asIs?: boolean }

/** Pure. Explorer wants `/select,"the path"` in one piece; no Windows path can hold a quote. */
export function folderCommand(platform: NodeJS.Platform, full: string): Command {
  if (platform === 'win32') return { program: 'explorer.exe', args: [`/select,"${full}"`], asIs: true };
  if (platform === 'darwin') return { program: 'open', args: ['-R', full] };
  return { program: 'xdg-open', args: [dirname(full)] };
}

/** Explorer answers 1 even when all went well, so only a program that does not start is a failure. */
export function showInFolder(full: string): Promise<void> {
  const { program, args, asIs } = folderCommand(process.platform, full);
  return new Promise((done, fail) => {
    const child = spawn(program, args, { detached: true, stdio: 'ignore', windowsVerbatimArguments: asIs });
    child.once('error', fail);
    child.once('spawn', () => { child.unref(); done(); });
  });
}
