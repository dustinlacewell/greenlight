/** What the director does, or wants to do, in the words of somebody who never saw its tools. Pure. */
import type { Asked } from '../../shared/director.ts';
import type { StepKind } from '../../shared/steps.ts';

type Input = Record<string, unknown>;
const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const short = (s: string, most = 90): string => { const one = s.replace(/\s+/g, ' ').trim(); return one.length > most ? `${one.slice(0, most - 1)}…` : one; };

/** From the top of the production, where it lies in there. */
function place(path: string, root: string): string {
  const [p, r] = [path, root].map((s) => s.replaceAll('\\', '/').replace(/\/+$/, ''));
  return p.toLowerCase().startsWith(`${r.toLowerCase()}/`) ? p.slice(r.length + 1) : p;
}
const fileOf = (i: Input, root: string) => place(text(i['file_path']) || text(i['notebook_path']) || text(i['path']), root);
const isShell = (tool: string) => tool === 'Bash' || tool === 'PowerShell';
const isMaker = (tool: string) => tool === 'Agent' || tool === 'Task';

/** One quiet line: "Reads studio/vision/the-work.md". */
export function doing(tool: string, input: Input, root: string): string {
  const file = fileOf(input, root);
  if (isShell(tool)) {
    const own = /\bgreenlight(?:\.exe)? ((?:[a-z][\w-]*)(?: [\w/.-]+)?)/.exec(text(input['command']))?.[1];
    return own ? `Runs greenlight ${short(own, 50)}` : `Runs a command${input['description'] ? `: ${short(text(input['description']))}` : ''}`;
  }
  if (isMaker(tool)) return `Gives a maker its work: ${short(text(input['description']))}`;
  if (tool === 'Read') return `Reads ${file}`;
  if (tool === 'Write') return `Writes ${file}`;
  if (tool === 'Edit' || tool === 'NotebookEdit') return `Changes ${file}`;
  if (tool === 'Glob' || tool === 'Grep') return 'Looks through the files';
  if (tool === 'WebSearch') return `Searches the web: ${short(text(input['query']))}`;
  if (tool === 'WebFetch') return `Reads a web page: ${short(text(input['url']))}`;
  if (tool === 'Skill') return `Opens the instructions for ${short(text(input['skill']), 50)}`;
  if (tool === 'SendMessage') return 'Writes to a maker';
  if (tool === 'TaskStop' || tool === 'KillShell') return 'Stops what goes on in the background';
  if (tool === 'TaskOutput' || tool === 'BashOutput' || tool === 'Monitor') return 'Looks at what goes on in the background';
  return 'Works';
}

const KINDS: Record<string, StepKind> = { Read: 'read', Write: 'write', Edit: 'write', NotebookEdit: 'write', Glob: 'look', Grep: 'look', WebSearch: 'web', WebFetch: 'web' };
export const kindOf = (tool: string): StepKind => (isShell(tool) ? 'command' : isMaker(tool) ? 'maker' : KINDS[tool] ?? 'other');

/** While the talk's memory is made shorter. */
export const SHORTENS = 'Makes its memory shorter';

/** While it still writes what a step needs; what the step is for is known only at its end. Without a tool it writes to the patron. */
export function writing(tool?: string): string {
  if (!tool) return 'Writes to you';
  if (isShell(tool)) return 'Writes a command';
  if (isMaker(tool)) return 'Writes to a maker';
  return ['Write', 'Edit', 'NotebookEdit'].includes(tool) ? 'Writes a file' : 'Thinking';
}

/** Signs that show nothing, or turn the order of the others around, are written out: what they read is what is done. */
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufe00-\ufe0f\ufeff\uffa0]|[\u{e0000}-\u{e0fff}]/gu;
export const openSigns = (s: string): string => s.replace(/\r\n/g, '\n').replace(HIDDEN, (c) => `\\u{${c.codePointAt(0)!.toString(16)}}`);

function wish(tool: string, i: Input, root: string): { words: string; detail?: string } {
  const file = fileOf(i, root);
  if (isShell(tool)) return { words: `run a command${i['description'] ? `: ${short(text(i['description']), 160)}` : ''}`, detail: text(i['command']) };
  if (isMaker(tool)) return { words: `start a maker: ${short(text(i['description']))}`, detail: text(i['prompt']) };
  if (tool === 'Write') return { words: `write the file ${file}`, detail: text(i['content']) };
  if (tool === 'Edit') return { words: `change the file ${file}`, detail: `Take out:\n${text(i['old_string'])}\n\nPut in:\n${text(i['new_string'])}` };
  if (tool === 'Read' || tool === 'Glob' || tool === 'Grep') return { words: `read ${file || 'files'}`, detail: text(i['pattern']) || undefined };
  if (tool === 'WebFetch') return { words: 'read a web page', detail: text(i['url']) };
  if (tool === 'WebSearch') return { words: 'search the web', detail: text(i['query']) };
  return { words: `use ${short(tool, 60)}`, detail: JSON.stringify(i, null, 1) };
}

/** All of a step: the command, the change to the file, the maker's order. */
export const whole = (tool: string, input: Input, root: string): string => wish(tool, input, root).detail ?? '';

export interface Wish { tool: string; input: Input; root: string; maker?: boolean; /** a path outside of what it may reach */ outside?: string }
/** The question as it stands on the page. Nothing of what will be done is cut off in `detail`. */
export function asking({ tool, input, root, maker, outside }: Wish): Omit<Asked, 'id'> {
  const { words, detail } = wish(tool, input, root);
  const reach = outside && !`${words}${detail ?? ''}`.includes(outside) ? `\n\nIt reaches: ${outside}` : '';
  // A command that is to go on in the background, or outside of its fence, is another thing than the same one without.
  const more = isShell(tool) && input['dangerouslyDisableSandbox'] === true ? '\n\nIt asks to run without the sandbox.' : '';
  const all = `${detail ?? ''}${reach}${more}`.trim();
  return { words: openSigns(`${maker ? 'A maker' : 'The director'} wants to ${words}`), ...(all ? { detail: openSigns(all) } : {}) };
}
