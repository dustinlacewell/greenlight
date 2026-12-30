/** JSON as the pages of a production have it: a blank behind `:` and `,`, and `indent` blanks before each line where it is given. Pure. */

export interface Looks { indent?: number; /** every sign outside of English as `\u1234` */ ascii?: boolean }

const plain = (v: string, ascii?: boolean) => {
  const said = JSON.stringify(v);
  return ascii ? said.replace(/[\x7f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`) : said;
};

/** A `Map` is a group whose names keep their order, also where they are numbers. What is `undefined` is not there. */
export function jsonText(value: unknown, looks: Looks = {}, deep = 0): string {
  const { indent, ascii } = looks;
  if (typeof value === 'string') return plain(value, ascii);
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  const isList = Array.isArray(value);
  const held = isList ? value.map((v) => jsonText(v, looks, deep + 1))
    : [...(value instanceof Map ? value : Object.entries(value))].filter(([, v]) => v !== undefined)
      .map(([name, v]) => `${plain(String(name), ascii)}: ${jsonText(v, looks, deep + 1)}`);
  const [open, close] = isList ? '[]' : '{}';
  if (!held.length) return open + close;
  if (indent === undefined) return open + held.join(', ') + close;
  const edge = (n: number) => `\n${' '.repeat(indent * n)}`;
  return `${open}${edge(deep + 1)}${held.join(`,${edge(deep + 1)}`)}${edge(deep)}${close}`;
}

export const isGroup = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
/** What this JSON says, or nothing where it is none. */
export function jsonOf(text: string): unknown {
  try { return JSON.parse(text); } catch { return undefined; }
}
