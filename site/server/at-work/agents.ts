/** The director's agents, at work and lately done, out of the folder where Claude Code keeps what each of them did. */
import { closeSync, fstatSync, globSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { Agent, AgentPage } from '../../shared/agent.ts';
import type { Maker } from '../../shared/at-work.ts';
import type { StepWhole } from '../../shared/steps.ts';
import { Refused } from '../../../core/refused.ts';
import { plain } from '../director/steps.ts';
import { homes } from './brief.ts';
import { pictureOf } from './pictures.ts';
import { keepNewest, nothingRead, readLine } from './record.ts';

const NAME = /^[\w-]{1,100}$/;
/** Lately done: so many, and not older than this. */
const [DONE, DAY] = [12, 86_400_000];
/** Of a long record only the end is read; so many of its steps and words are kept, of so many agents. */
const [TAIL, ITEMS, OPEN] = [6_000_000, 400, 8];

/** One record that grows: each look reads only what was added. */
function follow(path: string, root: string, tail = TAIL) {
  let read = nothingRead();
  let [seen, cut] = [0, false];
  function look(): void {
    const file = openSync(path, 'r');
    try {
      const { size } = fstatSync(file);
      if (size < seen) { read = nothingRead(); [seen, cut] = [0, false]; }
      const begins = seen === 0 && size > tail;
      if (begins) [seen, cut] = [size - tail, true];
      const piece = Buffer.alloc(size - seen);
      const news = piece.subarray(0, readSync(file, piece, 0, piece.length, seen));
      // A line is whole when its end is there; the first after a cut never is.
      let from = begins ? news.indexOf(10) + 1 : 0;
      for (let end = news.indexOf(10, from); end >= 0; end = news.indexOf(10, from)) {
        readLine(read, news.toString('utf8', from, end), root);
        from = end + 1;
      }
      seen += from;
      if (keepNewest(read, ITEMS)) cut = true;
    } finally { closeSync(file); }
  }
  return () => { look(); return { ...read, cut }; };
}

interface Parts {
  root: string;
  session: () => string | undefined;
  /** what it was told at its start */
  brief: (id: string) => string | undefined;
  folders?: () => string[];
}
/** Those at work now, and who one is whose start is kept. */
export interface Known { makers: Maker[]; was: (id: string, what: string) => Maker }
export function agentsIn({ root, session, brief, folders = () => homes(root) }: Parts) {
  const followed = new Map<string, ReturnType<typeof follow>>();
  /** Where the agents of this talk lie. An account that was changed leaves some in the other folder. */
  function records(id = '*'): Map<string, string> {
    const talk = session();
    if (!talk || !NAME.test(talk)) return new Map();
    return new Map(folders().flatMap((folder) => globSync(`projects/*/${talk}/subagents/agent-${id}.jsonl`, { cwd: folder }).map((p) => join(folder, p))).reverse()
      .map((path) => [basename(path, '.jsonl').slice('agent-'.length), path]));
  }
  /** The record of the talk itself; after a change of account there can be two. */
  function talks(): string[] {
    const talk = session();
    return talk && NAME.test(talk) ? folders().flatMap((folder) => globSync(`projects/*/${talk}.jsonl`, { cwd: folder }).map((p) => join(folder, p))) : [];
  }
  const name = (path: string): string | undefined => {
    try { return (JSON.parse(readFileSync(join(dirname(path), `${basename(path, '.jsonl')}.meta.json`), 'utf8')) as { description?: string }).description; } catch { return undefined; }
  };
  const done = ({ was }: Known, id: string, path: string, ended: number): Agent => ({ ...was(id, name(path) ?? 'Agent'), ended });
  const written = (path: string): number => Math.round(statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0);
  function pathOf(id: string): string {
    const path = NAME.test(id) ? records(id).get(id) : undefined;
    if (!path) throw new Refused('nothing is kept of this agent');
    return path;
  }
  function readOf(id: string) {
    const path = pathOf(id);
    const one = followed.get(path) ?? follow(path, root);
    // The one looked at last stands last; the longest unseen goes.
    followed.delete(path);
    followed.set(path, one);
    if (followed.size > OPEN) followed.delete(followed.keys().next().value!);
    return { path, ...one() };
  }
  return {
    list(known: Known, now = Date.now()): Agent[] {
      const over = [...records()].filter(([id]) => !known.makers.some((m) => m.id === id)).map(([id, path]) => ({ id, path, at: written(path) }))
        .filter(({ at }) => now - at < DAY).sort((a, b) => b.at - a.at).slice(0, DONE);
      return [...known.makers, ...over.map(({ id, path, at }) => done(known, id, path, at))];
    },
    page(known: Known, id: string): AgentPage {
      const { path, items, cut, model, memory } = readOf(id);
      const agent = known.makers.find((m) => m.id === id) ?? done(known, id, path, written(path));
      return { agent, brief: plain(brief(id) ?? ''), items, cut, ...(model ? { model } : {}), ...(memory ? { memory } : {}) };
    },
    /** `id`: the agent whose step it is; without one it is the director's own. */
    async picture(id: string | undefined, step: string, n: number) {
      for (const path of id ? [pathOf(id)] : talks()) {
        const found = await pictureOf(path, step, n);
        if (found) return found;
      }
      return undefined;
    },
    step: (id: string, step: string): StepWhole | undefined => readOf(id).steps.get(step),
  };
}
