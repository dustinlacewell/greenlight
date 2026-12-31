/** What Claude Code writes down of one agent, line by line, as the steps and words that a page shows. Pure. Nothing leaves here with a key in it. */
import type { AgentItem } from '../../shared/agent.ts';
import { PICTURE, type StepWhole } from '../../shared/steps.ts';
import { clockText } from '../../../core/formats/times.ts';
import { BARE, doing, kindOf, whole } from '../director/in-words.ts';
import { cutEnd, cutMiddle, light, plain } from '../director/steps.ts';

type Part = { type?: string; text?: string; id?: string; name?: string; input?: Record<string, unknown>; tool_use_id?: string; is_error?: boolean; content?: unknown };
interface Line {
  type?: string; uuid?: string; timestamp?: string; isCompactSummary?: boolean;
  message?: { model?: string; content?: string | Part[]; usage?: Record<string, unknown> };
  attachment?: { type?: string; prompt?: unknown; origin?: { kind?: string } };
  toolUseResult?: { backgroundTaskId?: string } | null;
}
/** The tool with which an agent hands back its report. */
const REPORT = 'SubagentHandback';
/** One that the program writes itself, where no model answered. */
const NO_MODEL = '<synthetic>';

export interface RecordRead { items: AgentItem[]; steps: Map<string, StepWhole>; model?: string; memory?: number }
export const nothingRead = (): RecordRead => ({ items: [], steps: new Map() });

const textOf = (content: unknown): string => (typeof content === 'string' ? content
  : Array.isArray(content) ? content.map((p: Part) => (p?.type === 'text' ? p.text ?? '' : p?.type === 'image' ? PICTURE : '')).filter(Boolean).join('\n') : '');
const number = (v: unknown): number => (typeof v === 'number' ? v : 0);

/** Agents seldom say what a command is for: its first line that does something stands for it. */
function wordsOf(tool: string, input: Record<string, unknown>, root: string): string {
  const words = doing(tool, input, root);
  if (words !== BARE) return words;
  const line = String(input['command'] ?? '').replace(/^\s*cd [^;&\n]*(?:;|&&|\n)\s*/, '').split('\n').find((l) => l.trim() && !l.trim().startsWith('#'))?.trim()
    // What is written into it stands in the step itself.
    .replace(/\s*<<-?\s*(['"]?)\w+\1/, '').replace(/^(python3?|node) -$/, '$1 script');
  return line ? `Running: ${line.length > 120 ? `${line.slice(0, 119)}…` : line}` : BARE;
}
function put(read: RecordRead, step: StepWhole): void {
  const item: AgentItem = { is: 'step', step: light(step) };
  const at = read.steps.has(step.id) ? read.items.findLastIndex((i) => i.is === 'step' && i.step.id === step.id) : -1;
  if (at < 0) read.items.push(item); else read.items[at] = item;
  read.steps.set(step.id, step);
}

function answered(read: RecordRead, line: Line, at: number, root: string): void {
  const { model, content, usage } = line.message ?? {};
  if (model && model !== NO_MODEL) {
    read.model = model;
    const memory = number(usage?.['input_tokens']) + number(usage?.['cache_creation_input_tokens']) + number(usage?.['cache_read_input_tokens']);
    if (memory) read.memory = memory;
  }
  if (!Array.isArray(content)) return;
  for (const [n, part] of content.entries()) {
    if (part.type === 'text' && part.text?.trim()) read.items.push({ is: 'said', id: `${line.uuid}-${n}`, at, text: plain(part.text) });
    if (part.type !== 'tool_use' || !part.id || !part.name) continue;
    const input = part.input ?? {};
    if (part.name === REPORT) { read.items.push({ is: 'report', id: part.id, at, text: plain(String(input['message'] ?? '')) }); continue; }
    const asked = cutEnd(plain(whole(part.name, input, root)));
    put(read, { id: part.id, at: clockText(new Date(at)), began: at, kind: kindOf(part.name), words: plain(wordsOf(part.name, input, root)), ...(doing(part.name, input, root) === BARE ? { bare: true } : {}), ...(asked ? { asked } : {}) });
  }
}
function cameBack(read: RecordRead, line: Line, at: number): void {
  const { content } = line.message ?? {};
  if (!Array.isArray(content)) return;
  for (const part of content) {
    const step = part.type === 'tool_result' && part.tool_use_id ? read.steps.get(part.tool_use_id) : undefined;
    if (!step) continue;
    const said = cutMiddle(plain(textOf(part.content)));
    put(read, { ...step, took: Math.max(0, at - step.began), ...(said ? { said } : {}), ...(part.is_error ? { wrong: true } : {}), ...(line.toolUseResult?.backgroundTaskId ? { beside: true } : {}) });
  }
}

/** One more line of the record. One that is cut, or says nothing to a reader, changes nothing. */
export function readLine(read: RecordRead, text: string, root: string): void {
  let line: Line | null;
  try { line = JSON.parse(text) as Line | null; } catch { return; }
  const at = Date.parse(line?.timestamp ?? '');
  if (!line || Number.isNaN(at)) return;
  if (line.type === 'assistant') answered(read, line, at, root);
  else if (line.type === 'user' && !line.isCompactSummary) cameBack(read, line, at);
  else if (line.type === 'attachment' && line.attachment?.origin?.kind === 'coordinator' && typeof line.attachment.prompt === 'string') read.items.push({ is: 'told', id: line.uuid ?? String(at), at, text: plain(line.attachment.prompt) });
}
/** Only the newest stay. Answers whether some went. */
export function keepNewest(read: RecordRead, most: number): boolean {
  if (read.items.length <= most) return false;
  for (const gone of read.items.splice(0, read.items.length - most)) if (gone.is === 'step') read.steps.delete(gone.step.id);
  return true;
}
