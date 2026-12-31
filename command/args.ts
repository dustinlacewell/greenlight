/**
 * What a command takes behind its name. It is declared as data, `parse` reads what was typed by it, and `helpPage` tells
 * it. Nothing here knows of a production. Pure.
 *
 *     takes: { file: word('the film'), grade: maybe('', oneOf(GRADES)), pictures: options('one they sent'), heart: flag() }
 */

/** The command was called in a way it does not know. It leaves with 2, and says how it is called. */
export class Misused extends Error {}

/** How one word is read. Nothing: it is not one of those. */
export interface Reader<V> { read(typed: string): V | undefined; /** what it has to be */ wants: string; choices?: readonly string[] }
export const text: Reader<string> = { read: (typed) => typed, wants: 'text' };
export const number: Reader<number> = { read: (typed) => (typed.trim() && Number.isFinite(Number(typed)) ? Number(typed) : undefined), wants: 'a number' };
export const whole: Reader<number> = { read: (typed) => (/^\s*[-+]?\d+\s*$/.test(typed) ? Number(typed) : undefined), wants: 'a whole number' };
export const oneOf = <C extends string>(choices: readonly C[]): Reader<C> =>
  ({ read: (typed) => choices.find((c) => c === typed), wants: `one of ${choices.join(', ')}`, choices });

type Sort = 'word' | 'maybe' | 'some' | 'any' | 'flag' | 'option' | 'options' | 'pair';
/** `shown`: how the help page writes it. `alone`: what an option means with nothing behind it. */
export interface Looks { shown?: string; alone?: unknown }
export interface Taken<V> extends Looks { sort: Sort; help: string; as: Reader<unknown>; /** only for the types */ gives?: V }
export type Takes = Record<string, Taken<any>>;
export type Args<T extends Takes> = { [K in keyof T]: T[K] extends Taken<infer V> ? V : never };

const of = (sort: Sort) => (help = '', as: Reader<unknown> = text, looks: Looks = {}): Taken<any> => ({ sort, help, as, ...looks });
/** One word, one that may be missing, or a list. Without a reader it is text. */
interface One { (help?: string, as?: undefined, looks?: Looks): Taken<string>; <V>(help: string, as: Reader<V>, looks?: Looks): Taken<V> }
interface Perhaps { (help?: string, as?: undefined, looks?: Looks): Taken<string | undefined>; <V>(help: string, as: Reader<V>, looks?: Looks): Taken<V | undefined> }
interface List { (help?: string, as?: undefined, looks?: Looks): Taken<string[]>; <V>(help: string, as: Reader<V>, looks?: Looks): Taken<V[]> }
/** Words in their places. */
export const word: One = of('word');
export const maybe: Perhaps = of('maybe');
/** All that are left: one at least, or none. Only the last place can be one of these. */
export const some: List = of('some');
export const any: List = of('any');
/** Said by name, in any place. `ownTurns` is typed `--own-turns`. */
export const flag = (help = ''): Taken<boolean> => of('flag')(help);
export const option: Perhaps = of('option');
/** Once for each. */
export const options: List = of('options');
/** Two words behind it. */
export const pair = (help = '', looks: Looks = {}): Taken<[string, string] | undefined> => of('pair')(help, text, looks);

/** A command that does several things: its first word chooses which, and each takes its own. The way '' is the one without a word. */
export interface Ways<W extends Record<string, Takes>> { ways: W }
export type Declared = Takes | Ways<Record<string, Takes>>;
export type Given<D> = D extends Ways<infer W> ? { [K in keyof W]: { way: K } & Args<W[K]> }[keyof W] : D extends Takes ? Args<D> : never;
export const inWays = <W extends Record<string, Takes>>(ways: W): Ways<W> => ({ ways });
const hasWays = (d: Declared): d is Ways<Record<string, Takes>> => 'ways' in d && !('sort' in d.ways);

const NAMED: readonly Sort[] = ['flag', 'option', 'options', 'pair'];
const typedAs = (key: string): string => `--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
const isNamed = ([, taken]: [string, Taken<unknown>]): boolean => NAMED.includes(taken.sort);
/** A number below nought and a sentence are no names of options, however they begin. */
const looksNamed = (typed: string): boolean => /^-./.test(typed) && !/^-(\d+|\d*\.\d+)$/.test(typed) && !typed.includes(' ');

export const asksForHelp = (typed: readonly string[]): boolean =>
  typed.slice(0, typed.includes('--') ? typed.indexOf('--') : typed.length).some((w) => w === '-h' || w === '--help');

export function parse<D extends Declared>(declared: D, typed: readonly string[]): Given<D> {
  if (!hasWays(declared)) return parseOne(declared as Takes, typed) as Given<D>;
  const ways = Object.keys(declared.ways);
  const [way = '', ...rest] = typed;
  const known = ways.filter(Boolean).join(', ');
  if (!ways.includes(way)) throw new Misused(way ? `it does not know \`${way}\`: ${known}` : `which? ${known}`);
  return { way, ...parseOne(declared.ways[way], rest) } as Given<D>;
}

function parseOne(takes: Takes, typed: readonly string[]): Record<string, unknown> {
  const { words, named } = sortedOut(takes, typed);
  return { ...inPlaces(Object.entries(takes).filter((t) => !isNamed(t)), words), ...named };
}

const read = (key: string, { as }: Taken<unknown>, typed: string): unknown => {
  const value = as.read(typed);
  if (value === undefined) throw new Misused(`${key}: \`${typed}\` is not ${as.wants}`);
  return value;
};

/** The words that stand in places, and what was said by name. */
function sortedOut(takes: Takes, typed: readonly string[]): { words: string[]; named: Record<string, unknown> } {
  const known = new Map(Object.entries(takes).filter(isNamed).map(([key, taken]) => [typedAs(key), { key, taken }]));
  const words: string[] = [];
  const named: Record<string, unknown> = Object.fromEntries([...known.values()].map(({ key, taken }) => [key, { flag: false, options: [] }[taken.sort as string]]));
  const left = [...typed];
  while (left.length) {
    const next = left.shift()!;
    if (next === '--') { words.push(...left.splice(0)); break; }
    if (!looksNamed(next)) { words.push(next); continue; }
    const [name, ...value] = next.split('=');
    const full = fullName([...known.keys()], name);
    const { key, taken } = known.get(full)!;
    if (taken.sort === 'flag') {
      if (value.length) throw new Misused(`${full} takes nothing behind it`);
      named[key] = true;
      continue;
    }
    if (value.length) left.unshift(value.join('='));
    const take = (): string | undefined => (value.length || (left.length && left[0] !== '--' && !looksNamed(left[0])) ? left.shift() : undefined);
    if (taken.sort === 'pair') {
      const two = [take(), take()];
      if (two.includes(undefined)) throw new Misused(`${full} takes two words: ${taken.shown ?? ''}`);
      named[key] = two;
      continue;
    }
    const behind = take();
    if (behind === undefined && !('alone' in taken)) throw new Misused(`${full} takes something behind it: ${shownOf(key, taken)}`);
    const one = behind === undefined ? taken.alone : read(full, taken, behind);
    named[key] = taken.sort === 'options' ? [...named[key] as unknown[], one] : one;
  }
  return { words, named };
}

/** The beginning of a name is enough where only one begins like that. */
function fullName(known: string[], typed: string): string {
  const meant = known.includes(typed) ? [typed] : known.filter((name) => typed.startsWith('--') && name.startsWith(typed));
  if (meant.length !== 1) throw new Misused(meant.length ? `\`${typed}\` may be ${meant.join(' or ')}` : `it does not know \`${typed}\``);
  return meant[0];
}

/** Each place takes its word, from the first on; one that may stay empty leaves enough for those that may not. */
function inPlaces(places: [string, Taken<unknown>][], words: string[]): Record<string, unknown> {
  const needed = (from: number): number => places.slice(from).filter(([, t]) => t.sort === 'word' || t.sort === 'some').length;
  const left = [...words];
  const missing = places.filter(([, t]) => t.sort === 'word' || t.sort === 'some').slice(left.length).map(([key, t]) => shownOf(key, t));
  if (missing.length) throw new Misused(`it lacks ${missing.join(' and ')}`);
  const out = Object.fromEntries(places.map(([key, taken], k) => {
    if (taken.sort === 'some' || taken.sort === 'any') return [key, left.splice(0, left.length - needed(k + 1)).map((w) => read(key, taken, w))];
    return [key, taken.sort === 'word' || left.length > needed(k + 1) ? read(key, taken, left.shift()!) : undefined];
  }));
  if (left.length) throw new Misused(`it can do nothing with ${left.map((w) => `\`${w}\``).join(' ')}`);
  return out;
}

// ---- the help page

const shownOf = (key: string, { shown, as }: Taken<unknown>): string => shown ?? as.choices?.join('|') ?? key.replace(/[A-Z]/g, (c) => ` ${c}`).toUpperCase();

function usageOf([key, taken]: [string, Taken<unknown>]): string {
  const [name, shown] = [typedAs(key), shownOf(key, taken)];
  switch (taken.sort) {
    case 'word': return shown;
    case 'maybe': return `[${shown}]`;
    case 'some': return `${shown} ...`;
    case 'any': return `[${shown} ...]`;
    case 'flag': return `[${name}]`;
    case 'options': return `[${name} ${shown}] ...`;
    default: return 'alone' in taken ? `[${name} [${shown}]]` : `[${name} ${shown}]`;
  }
}

const usageLine = (name: string, takes: Takes): string => {
  const all = Object.entries(takes);
  return ['greenlight', name, ...all.filter((t) => !isNamed(t)).map(usageOf), ...all.filter(isNamed).map(usageOf)].join(' ');
};
export const usage = (name: string, declared: Declared): string[] =>
  (hasWays(declared) ? Object.entries(declared.ways).map(([way, takes]) => usageLine(`${name} ${way}`.trim(), takes)) : [usageLine(name, declared)]);

/** How it is called, what it is for, and what each part means. */
export function helpPage(name: string, about: string, declared: Declared): string {
  const parts = hasWays(declared) ? Object.values(declared.ways) : [declared];
  const told = new Map(parts.flatMap((takes) => Object.entries(takes)).filter(([, t]) => t.help)
    .map((t) => [isNamed(t) ? usageOf(t).replace(/^\[|\](?: \.\.\.)?$/g, '') : shownOf(...t), t[1].help]));
  const wide = Math.min(28, Math.max(0, ...[...told.keys()].map((k) => k.length)));
  return [usage(name, declared).join('\n'), about, [...told].map(([what, help]) => `  ${what.padEnd(wide)}  ${help}`).join('\n')].filter(Boolean).join('\n\n');
}
