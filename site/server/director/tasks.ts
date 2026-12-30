/** What goes on beside the talk: the program names all of it with each change, and tells between two changes what each maker does. */
import type { AtWork } from '../../shared/director.ts';
import { openSigns } from './in-words.ts';
import { masked } from './mask.ts';

/** Only what is used of the program's own message. */
interface Task { task_id: string; task_type: string; description: string; parent_task_id?: string; ambient?: boolean }
interface Progress { task_id: string; description?: string; summary?: string; last_tool_name?: string }

const MOST = 120;
const short = (words: string): string => { const one = openSigns(masked(words)).replace(/\s+/g, ' ').trim(); return one.length > MOST ? `${one.slice(0, MOST - 1)}…` : one; };

export function tasks(now: () => number = Date.now) {
  let all: AtWork[] = [];
  return {
    /** The whole list, anew. Since when, and what it does, are kept from before. */
    are(list: Task[]): AtWork[] {
      const before = new Map(all.map((t) => [t.id, t]));
      return all = list.filter((t) => !t.ambient).map((t): AtWork => {
        const known = before.get(t.task_id);
        return { id: t.task_id, what: t.description, maker: /agent/.test(t.task_type), since: known?.since ?? now(), ...(known?.doing ? { doing: known.doing } : {}), ...(t.parent_task_id ? { by: t.parent_task_id } : {}) };
      });
    },
    /** Nothing where it changes nothing. */
    does({ task_id, description, summary, last_tool_name: tool }: Progress): AtWork[] | undefined {
      const one = all.find((t) => t.id === task_id);
      const own = description && description !== one?.what ? description : '';
      const doing = short(summary || own || (tool ? `Uses ${tool}` : ''));
      if (!one?.maker || !doing || doing === one.doing) return undefined;
      return all = all.map((t) => (t === one ? { ...t, doing } : t));
    },
  };
}
export type Tasks = ReturnType<typeof tasks>;
