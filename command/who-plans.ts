/**
 * Is it a maker who calls? The director's program writes down each step of the director itself, and none of its makers'
 * (docs/formats/directors-steps.md). So a call out of the director's session, while the director has no such step open, is a maker's.
 */
import { isGroup, jsonOf } from '../core/formats/json.ts';
import { pattern } from '../core/formats/patterns.ts';
import { page } from '../core/production.ts';
import type { Desk } from './command.ts';

const SESSION = 'CLAUDE_CODE_SESSION_ID';
const CALL = pattern(String.raw`\bgreenlight\b.{0,40}?\bplan\b`, 's');
/** Seconds between two looks, and how many of them: the step is written at the moment the command starts. */
const LOOK = 0.1;
const LOOKS = 20;

/** A maker's order may speak of the command, so only a command counts. Only where it can be told: the patron at a terminal and a director outside the site are never taken for one. */
export async function isAMaker({ production: p, env, pause }: Desk): Promise<boolean> {
  const folder = `${p.pages.own}/director`;
  const session = env[SESSION];
  if (!session || session !== (jsonOf(page(p, `${folder}/session.json`)) as { session?: unknown } | null | undefined)?.session) return false;
  for (let looks = 0; !directorCalls(page(p, `${folder}/steps.jsonl`)); looks++) {
    if (looks === LOOKS) return true;
    await pause(LOOK);
  }
  return false;
}

/** A step of this command that has not ended, among the newest. */
function directorCalls(steps: string): boolean {
  const newest = new Map<unknown, Record<string, unknown>>();
  for (const line of steps.split('\n').slice(-400)) {
    const step = jsonOf(line);
    if (isGroup(step) && 'id' in step) newest.set(step.id, step);
  }
  return [...newest.values()].some((s) => s.kind === 'command' && !('took' in s) && CALL.test(String(s.asked ?? '')));
}
