/** Something foreign is laid into this production: a kit, or a thing of a peer. The same steps for both, and never over something of ours (docs/formats/kits.md). */
import { existsSync } from 'node:fs';
import { laidText, LISTS, readLaid, type Laid } from '../core/formats/kits.ts';
import { faults } from '../core/formats/pages.ts';
import { slashed } from '../core/formats/paths.ts';
import { clockText } from '../core/formats/times.ts';
import { at, shown, type Production } from '../core/production.ts';
import { Refused } from '../core/refused.ts';
import { copyWhole, read } from '../core/store/files.ts';
import { held } from '../core/store/lock.ts';
import { writeWhole } from '../core/store/whole.ts';
import type { Desk } from './command.ts';
import { lyingThere, stepFor, targetOf, type Step } from './kits.ts';

/** What a step brings, and what lies there afterwards as the other has it. */
const COMES: readonly Step['does'][] = ['new', 'changed'];
const LIES_THERE: readonly Step['does'][] = [...COMES, 'same'];
const GONE_FROM = { kit: 'IN THE KIT', peer: "ON THE PEER'S SHELF" };

export interface Parcel {
  from: keyof typeof GONE_FROM;
  /** the name of the list in the stock that remembers it */
  list: string;
  version: string;
  files: [place: string, source: string][];
  /** Only of what comes thing by thing: the things in it, and which of the places remembered belong to them. */
  part?: { things: string[]; has(place: string): boolean };
  title(before: Laid): string;
  /** the last lines, when it is done */
  next(came: Step[]): string[];
}
/** `before`: what was remembered. `gone`: the places it laid then and does not name now, where the file is still here. */
interface Taking { parcel: Parcel; before: Laid; steps: Step[]; gone: string[] }

/** Leaves with 1 when something was left alone or a page cannot be used. */
export async function takeIn(desk: Desk, parcel: Parcel, look: boolean): Promise<number> {
  const { production: p, say } = desk;
  const list = at(p, listOf(p, parcel.list));
  lyingThere(list, at(p, p.paths.stock)); // refuses a link that leads out
  const take = () => laidIn(desk, parcel, list, look);
  const taking = look ? take() : await held(list, take);
  const unusable = taking.steps.filter((s) => s.source.endsWith('.md') && LIES_THERE.includes(s.does))
    .flatMap((s) => faults(read(s.source)).map((fault) => `${shown(p, s.target)} ${fault}`));
  say(telling(p, taking, unusable, look).join('\n'));
  return unusable.length || taking.steps.some((s) => s.does === 'left') ? 1 : 0;
}
export const listOf = (p: Production, name: string): string => `${p.paths.stock}/${LISTS}/${name}.json`;

function laidIn({ production: p, now }: Desk, parcel: Parcel, list: string, look: boolean): Taking {
  const { files, part } = parcel;
  const before = remembered(list, parcel.from);
  const brings = new Set(files.map(([place]) => place.split('/')).filter(([, , name]) => name === 'department.md').map(([, department]) => department));
  const stepOf = ([place, source]: [string, string]): Step => stepFor(p, place, source, before.files[place], brings);
  let steps = files.map(stepOf); // all of it first: a refusal comes before the first file
  const missing = Object.keys(before.files).filter((place) => !files.some(([named]) => named === place));
  const gone = missing.filter((place) => (!part || part.has(place)) && existsSync(targetOf(p, place)));
  if (!look) {
    const time = clockText(now());
    steps = files.map((file) => laidDown(stepOf(file))); // and each once more: somebody may have written meanwhile
    const others = part ? missing.filter((place) => !part.has(place)) : [];
    const taken = part && { ...before.taken, ...Object.fromEntries(part.things.map((thing) => [thing, time])) };
    writeWhole(list, laidText({ name: parcel.list, version: parcel.version, at: time, files: marks(steps, before.files, [...gone, ...others]), taken }));
  }
  return { parcel, before, steps, gone };
}

function remembered(list: string, from: Parcel['from']): Laid {
  const laid = readLaid(read(list));
  if (!laid) throw new Refused(`${list} cannot be read, so nobody knows which files came from this ${from}. Mend it, or delete it: then every file that differs is left alone.`);
  return laid;
}

function laidDown(step: Step): Step {
  if (COMES.includes(step.does)) copyWhole(step.source, step.target);
  return step;
}

/** Of a file that was left alone the old mark stays; of one that came or was there already, the mark of the other's. */
function marks(steps: Step[], before: Record<string, string>, keep: string[]): Record<string, string> {
  return Object.fromEntries([
    ...keep.map((place) => [place, before[place]]),
    ...steps.flatMap((s) => (LIES_THERE.includes(s.does) ? [[s.place, s.mark]] : s.place in before ? [[s.place, before[s.place]]] : [])),
  ]);
}

/* --- what is said --- */

const files = (count: number): string => `${count} file${count === 1 ? '' : 's'}`;

function telling(p: Production, { parcel, before, steps, gone }: Taking, unusable: string[], look: boolean): string[] {
  const came = steps.filter((s) => COMES.includes(s.does));
  const left = steps.filter((s) => s.does === 'left');
  const changed = steps.filter((s) => s.does === 'changed').length;
  const there = steps.filter((s) => s.does === 'same' || s.does === 'kept').length;
  const headline = came.length ? (look ? 'This would happen. Nothing is written yet.' : 'It is taken in.') : left.length ? 'Nothing is laid down.' : 'Everything of it is there already.';
  return [
    parcel.title(before),
    headline,
    ...arrived(p, came, look),
    ...(changed ? [`  ${files(changed)} of these ${look ? 'would replace' : 'replaced'} an older one of this ${parcel.from} that you had not changed`] : []),
    ...(there && (came.length || left.length) ? [`  ${files(there)} ${there === 1 ? 'was' : 'were'} there already`] : []),
    ...(left.length ? [`\nLEFT ALONE: ${files(left.length)}`, ...left.map((s) => `  ${shown(p, s.target)}: ${s.why}. The ${parcel.from}'s own: ${slashed(s.source)}`)] : []),
    ...(gone.length ? [`\nNO LONGER ${GONE_FROM[parcel.from]}, and still here: ${files(gone.length)}. Delete what nobody needs.`, ...gone.map((place) => `  ${shown(p, targetOf(p, place))}`)] : []),
    ...(unusable.length ? ['\nPAGES THAT OTHERS CANNOT USE YET (docs/formats/page-heads.md):', ...unusable.map((fault) => `  ${fault}`)] : []),
    '',
    ...(look ? ['To do it: the same command without --look'] : whatNow(p, parcel, steps)),
  ];
}

/** One line for the stock and one for the departments, with what lies directly in them. */
function arrived(p: Production, came: Step[], look: boolean): string[] {
  return (['stock', 'departments'] as const).flatMap((kind) => {
    const inside = came.filter((s) => s.place.startsWith(`${kind}/`)).map((s) => s.place.split('/')[1]);
    if (!inside.length) return [];
    const many = kind === 'stock' ? `${files(inside.length)}:` : `${inside.length} page${inside.length === 1 ? '' : 's'} for`;
    return [`  ${p.paths[kind]}/ ${look ? 'would get' : 'got'} ${many} ${[...new Set(inside)].join(', ')}`];
  });
}

function whatNow(p: Production, parcel: Parcel, steps: Step[]): string[] {
  return [
    ...(steps.some((s) => s.place.startsWith('stock/')) ? [`Where a page of the ${parcel.from} names a file, look for it from ${p.paths.stock}/.`] : []),
    ...parcel.next(steps.filter((s) => COMES.includes(s.does))),
  ];
}
