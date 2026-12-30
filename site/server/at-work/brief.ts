/** The first words a maker was given, out of what Claude Code keeps of it: they stay there when its session is opened anew. */
import { closeSync, globSync, openSync, readFileSync, readSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ownFile } from '../base/own-file.ts';
import { DIR } from '../../shared/folders.ts';

/** `at`: when it was started first */
export interface Brief { asked: string; at?: number }
const NAME = /^[\w-]{1,100}$/;
/** Such a file can hold many megabytes; the brief stands within its first few thousand signs. */
const HEAD = 512_000;

/** Pure. */
export function briefIn(head: string): Brief | undefined {
  // The last line may be cut.
  for (const line of head.split('\n').slice(0, -1)) {
    let said: { type?: unknown; timestamp?: unknown; message?: { content?: unknown } } | null;
    try { said = JSON.parse(line); } catch { return undefined; }
    if (said?.type !== 'user') continue;
    const asked = said.message?.content;
    if (typeof asked !== 'string') return undefined;
    const at = Date.parse(String(said.timestamp));
    return { asked, ...(Number.isNaN(at) ? {} : { at }) };
  }
  return undefined;
}
function headOf(path: string): string {
  const file = openSync(path, 'r');
  try { const piece = Buffer.alloc(HEAD); return piece.subarray(0, readSync(file, piece, 0, HEAD, 0)).toString('utf8'); } finally { closeSync(file); }
}

/** Where Claude Code keeps its talks: the folder of the account in use, then its usual one. */
export function homes(root: string): string[] {
  let used: unknown;
  try { used = JSON.parse(readFileSync(ownFile(root, DIR.cache, 'account.json'), 'utf8')).folder; } catch { /* the usual one */ }
  return [...(typeof used === 'string' && used ? [used] : []), process.env['CLAUDE_CONFIG_DIR'] || join(homedir(), '.claude')];
}
/** Each is read once: a brief never changes. */
export function briefs(root: string, folders = () => homes(root)) {
  const known = new Map<string, Brief>();
  return (session: string | undefined, id: string): Brief | undefined => {
    if (!session || !NAME.test(session) || !NAME.test(id)) return undefined;
    const found = known.get(id);
    if (found) return found;
    for (const folder of folders()) {
      try {
        const [path] = globSync(`projects/*/${session}/subagents/agent-${id}.jsonl`, { cwd: folder });
        const brief = path && briefIn(headOf(join(folder, path)));
        if (brief) { known.set(id, brief); return brief; }
      } catch { /* it lies in the next one, or it is not known */ }
    }
    return undefined;
  };
}
