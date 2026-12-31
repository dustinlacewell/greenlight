/** A kit: parts for film making that somebody hands to another production (docs/formats/kits.md). Pure. */
import { Refused } from '../refused.ts';
import { isGroup, jsonOf, jsonText } from './json.ts';
import { byName, unix, words } from './text.ts';

/** `stock`: files and folders of the kit. `departments`: a department and a page of the kit for it. `leave`: what of them stays behind. */
export interface Kit { name: string; what: string; version: string; stock: string[]; departments: { department: string; page: string }[]; leave: string[]; next: string }

/** where a place in a production begins */
export const HOMES = ['stock/', 'departments/'];
/** the folder in the stock that remembers what each kit laid down */
export const LISTS = 'kits';
const NAME = /^[a-z0-9][a-z0-9-]*$/;
/** Of a kit, a department or a peer: it becomes the name of a file. */
export const isName = (name: string): boolean => NAME.test(name) && !unfit(name);
const NOT_IN_NAMES = /[\\:*?"<>|]/;
/** Windows takes these for machines, whatever follows the dot. */
const DEVICES = /^(con|prn|aux|nul|com\d|lpt\d)(\.[^\n]*)?$/i;
/** Signs that cannot be printed, or steer a window. */
const HIDDEN = /[\p{C}\p{Zl}\p{Zp}]|(?! )\p{Zs}/u;

/** The kit that kit.json describes. The refusal says what is wrong with it, and its sentence goes on after the name of the page. */
export function readKit(text: string): Kit {
  let given: unknown;
  try { given = JSON.parse(unix(text)); } catch (e) { throw new Refused(`is not valid JSON: ${(e as Error).message}`); }
  if (!isGroup(given)) throw new Refused('must hold one group: {"name": ..., "stock": [...]}');
  const { name } = given;
  const departments = orNone(given.departments) ?? {};
  if (typeof name !== 'string' || !isName(name)) throw new Refused('needs a `name` of small letters, digits and dashes. Every later version keeps it.');
  if (!isGroup(departments)) throw new Refused('`departments` must be a group: {"camera": ["guides/camera.md"]}');
  const kit: Kit = {
    name, what: oneLine(given.what), version: oneLine(given.version), stock: paths(given, 'stock'),
    departments: Object.keys(departments).flatMap((department) => paths(departments, department).map((page) => ({ department, page }))),
    leave: listed(given, 'not'), next: oneLine(given.next),
  };
  if (!kit.stock.length && !kit.departments.length) throw new Refused('names nothing under `stock` or `departments`');
  if (kit.stock.some((path) => path.split('/')[0].toLowerCase() === LISTS)) throw new Refused(`names \`${LISTS}\` under \`stock\`, and there the production keeps its lists of all kits`);
  for (const { department, page } of kit.departments) {
    if (!isName(department)) throw new Refused(`\`${department}\` is no name of a department`);
    if (!page.endsWith('.md')) throw new Refused(`gives ${page} to ${department}, and a handbook holds only pages that end with .md`);
  }
  return kit;
}

/** A kit may write an empty list, group or text where it has nothing to say. */
const orNone = (v: unknown): unknown => (!v || (typeof v === 'object' && !Object.keys(v).length) ? undefined : v);

function listed(group: Record<string, unknown>, key: string): string[] {
  const found = orNone(group[key]) ?? [];
  if (!Array.isArray(found) || !found.every((x) => typeof x === 'string' && x)) throw new Refused(`\`${key}\` must be a list of names: ["...", "..."]`);
  return found;
}
/** The paths under a key, without a slash at the end, each fit to be used. */
function paths(group: Record<string, unknown>, key: string): string[] {
  const found = listed(group, key).map((p) => (p.endsWith('/') ? p.slice(0, -1) : p));
  for (const path of found) {
    const fault = unfit(path);
    if (fault) throw new Refused(`names \`${printable(path)}\` under \`${key}\`, and that ${fault}`);
  }
  return found;
}

/**
 * kits/NAME.json in the stock: what a kit laid down here, each file by its place and with the mark it had.
 * `taken`: only of a peer, from whom things come one by one: when each was last taken.
 */
export interface Laid { version: string; files: Record<string, string>; taken?: Record<string, string> }
/** Nothing where it cannot be read; the empty text is a kit that never came. */
export function readLaid(text: string): Laid | undefined {
  const found = text ? jsonOf(text) : {};
  if (!isGroup(found)) return undefined;
  const files = orNone(found.files) ?? {};
  const fits = isGroup(files) && Object.keys(files).every((place) => !unfit(place) && HOMES.some((home) => place.startsWith(home)));
  if (!fits) return undefined;
  return { version: oneLine(found.version), files: files as Record<string, string>, ...(isGroup(found.taken) ? { taken: found.taken as Record<string, string> } : {}) };
}
export const laidText = ({ name, version, at, files, taken }: Laid & { name: string; at: string }): string =>
  `${jsonText({ name, version, at, files: inOrder(files), taken: taken && inOrder(taken) }, { indent: 1 })}\n`;

const inOrder = (group: Record<string, string>): Record<string, string> => Object.fromEntries(Object.entries(group).sort(([a], [b]) => byName(a, b)));

/** Why a path of a kit cannot be used, on whatever system; empty when it can. */
export function unfit(path: string): string {
  const parts = path.split('/');
  if (path.startsWith('/') || parts.includes('..') || /^[A-Za-z]:/.test(path)) return 'leads out of the kit';
  if (NOT_IN_NAMES.test(path) || HIDDEN.test(path)) return 'has a sign in it that not every system allows in a name; folders are parted by /';
  if (parts.some((p) => !p || p.startsWith('.') || /[. ]$/.test(p) || DEVICES.test(p))) return 'has a part that is no name for a file or folder everywhere';
  return '';
}

/** What a kit says of itself, on one line and without signs that steer a window. */
export const oneLine = (said: unknown): string => printable(words(said === undefined || said === null ? '' : String(said)).join(' '));
export const printable = (said: string): string => [...said].map((c) => (HIDDEN.test(c) ? '?' : c)).join('');
