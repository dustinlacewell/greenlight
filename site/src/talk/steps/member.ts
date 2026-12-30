/** Who a step is about: the one it starts, or the one it writes to, by department. Pure. */
import type { StepWhole } from '../../../shared/steps.ts';
import { whoIs } from '../panel/work.ts';

/** One of the crew, as far as it is known. `what`: its job in plain words */
export interface Member { departments: string[]; job?: string; what?: string }

/** One line of a brief: `greenlight begin JOB PLACE DEPARTMENT …`. A name in capitals only shows how it is written. */
const BEGIN = /\bgreenlight(?:\.exe)? begin ([a-z0-9][a-z0-9-]*)(?: ([^\s`'"]+)((?: [a-z][a-z0-9-]*)*))?/g;
/** From the step that started it. `names`: the departments there are, by id. */
export function memberIn({ asked = '', words }: Pick<StepWhole, 'asked' | 'words'>, names: Record<string, string>): Member {
  const begins = [...asked.matchAll(BEGIN)].map(([, job, , rest = '']) => {
    const all = rest.trim().split(' ');
    const end = all.findIndex((d) => !(d in names));
    return { job, departments: end < 0 ? all : all.slice(0, end) };
  });
  const best = begins.find((b) => b.departments.length) ?? begins[0];
  const what = words.replace(/^[^:]*: /, '');
  return { departments: best?.departments ?? [], ...(best ? { job: best.job } : {}), what };
}
/** The id it is written to under, as its start answered. */
export const idIn = (said = ''): string | undefined => /\bagentId: ([\w-]+)/.exec(said)?.[1];

/** The departments; where none is known, the name of the job. */
export function memberWords(member: Member | undefined, names: Record<string, string>): string {
  if (member?.departments.length) return whoIs(member, names).all;
  return member?.job ?? '';
}

const field = (asked: string, name: string): string => {
  const it = new RegExp(`"${name}": ("(?:[^"\\\\]|\\\\.)*")`).exec(asked)?.[1];
  try { return it ? (JSON.parse(it) as string) : ''; } catch { return ''; }
};
export interface Message { to: string; subject: string; text: string }
/** What a message says. Of a very long one the end is missing, and then its text. */
export const messageIn = (asked = ''): Message => ({ to: field(asked, 'to'), subject: field(asked, 'summary'), text: field(asked, 'message') });
