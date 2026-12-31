/** Our own shelf, made anew whenever somebody asks: what `share` names, less what must stay in the house (docs/formats/peers.md). */
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { head } from '../formats/pages.ts';
import { printable, readLaid, unfit } from '../formats/kits.ts';
import { mayLie, MOST, type OnShelf, type Shelf } from '../formats/shelf.ts';
import { PROGRAM } from '../formats/programs.ts';
import { byName } from '../formats/text.ts';
import { entries } from '../pages.ts';
import { at, page, real, type Production } from '../production.ts';
import { Refused } from '../refused.ts';
import { staysBehind } from '../rules/kits.ts';
import { leakFinder, NAME } from '../rules/offer.ts';
import { keptByCard, pathOf, shared, thingAt, within } from '../rules/peers.ts';
import { isLink, isText, markOfData, matching } from '../store/files.ts';
import { ofThisFilm } from './of-this-film.ts';

/** What was not laid on the shelf, by its path in this production. */
export interface Held { path: string; why: string }
/** Where a shelf is read from. What it gives is foreign: nobody has looked at it yet. */
export interface Source { shelf(): Promise<unknown>; file(mark: string): Promise<Uint8Array> }

/** bytes of a text that is read for names; a larger one stays, for nobody can say what is in it */
const READABLE = 4_000_000;

/** A production as its peers see it. Only what lies on the shelf can be asked for. `now`: a shelf somebody keeps; it is made once for each house without it. */
export function houseOf(p: Production, now?: () => Promise<Shelf>): Source {
  let made: Shelf | undefined;
  const ours = now ?? (async () => (made ??= ourShelf(p).shelf));
  return {
    shelf: ours,
    file: async (mark) => {
      const file = (await ours()).files.find((one) => one.mark === mark);
      if (!file) throw new Refused(`no file with the mark ${printable(mark)} lies on the shelf`);
      const data = readFileSync(at(p, pathOf(file.path, p.paths)));
      if (markOfData(data) !== mark) throw new Refused(`${file.path} was changed at this moment. Ask again.`); // the new one was not read for names
      return data;
    },
  };
}

export function ourShelf(p: Production): { shelf: Shelf; held: Held[] } {
  const held: Held[] = [];
  const hold = (place: string, why: string): void => { held.push({ path: isShareable(place) ? pathOf(place, p.paths) : place, why }); };
  if (!p.settings.share.length) return { shelf: { files: [], changelog: [] }, held };
  const places = named(p, hold);
  const { sure, joined, said } = ofThisFilm(p);
  const find = leakFinder(sure, said, joined);
  const files = places.flatMap((place) => onShelf(p, place, new Set(places), find, hold));
  const things = new Set(files.map((file) => thingAt(file.path)));
  const tells = (words: string): boolean => find(words, { sources: true }).length > 0;
  return { shelf: { files, changelog: entries(p).flatMap((entry) => shared(entry, p.paths, things, tells)) }, held };
}

const isShareable = (place: string): boolean => within(place, 'stock') || within(place, 'departments');

type Hold = (place: string, why: string) => void;

/** One file as the shelf names it, or why it stays. */
function onShelf(p: Production, place: string, others: ReadonlySet<string>, find: ReturnType<typeof leakFinder>, hold: Hold): OnShelf[] {
  const stay = (why: string): OnShelf[] => { hold(place, why); return []; };
  const path = at(p, pathOf(place, p.paths));
  const { size } = lstatSync(path);
  if (size > MOST.file) return stay(`larger than ${MOST.file / 1e6} MB`);
  // programs write first_boat where a page writes first-boat
  const namesIn = (words: string) => find(words.replaceAll('_', '-')).filter((leak) => leak.what === NAME);
  const [inPath] = namesIn(place.replaceAll('/', ' / '));
  if (inPath) return stay(`${inPath.what} in its own name: ${inPath.words}`);
  const data = readFileSync(path);
  if (isText(data)) {
    if (size > READABLE) return stay(`a text larger than ${READABLE / 1e6} MB, too long to be read for names`);
    const text = data.toString('utf8');
    // a page may show the picture beside it, and a program say what it writes: a bare name tells nothing of a film
    const lies = (file: string): boolean => !file.includes('/') || others.has(posix.join(posix.dirname(place), file)) || others.has(file);
    const found = find(text, { sources: true, lies });
    const [leak, ...more] = found.length || !text.includes('_') ? found : namesIn(text);
    if (leak) return stay(`line ${leak.line}: ${leak.what}: ${leak.words}${more.length ? ` (and ${more.length} more)` : ''}`);
  } else if (/\.md$/i.test(place) || PROGRAM.has(posix.extname(place).toLowerCase())) return stay('it is no plain text, so nobody can read it for names');
  return [{ path: place, size, mark: markOfData(data) }];
}

/** Every file below what `share` names, each once, in the order of names. */
function named(p: Production, hold: Hold): string[] {
  const [stays, fromPeers] = [staysOf(p), takenFromPeers(p)];
  const found = new Map<string, string>();
  const goes = (place: string): void => {
    if (!mayLie(place) || stays(place)) return;
    const fault = unfit(place);
    if (fault) return hold(place, `it ${fault}`);
    if (fromPeers.has(place)) return hold(place, 'it came from a peer, who shares it himself');
    if (!found.has(place.toLowerCase())) found.set(place.toLowerCase(), place);
  };
  for (const share of p.settings.share) {
    if (!isShareable(share)) hold(share, '`share` names it, and only what lies in `stock/` or `departments/` can be shared');
    else walk(p, share, goes, hold);
  }
  return [...found.values()].sort(byName);
}

function walk(p: Production, share: string, goes: (place: string) => void, hold: Hold): void {
  const [home, ...rest] = share.split('/');
  const top = real(at(p, pathOf(home, p.paths))); // the production itself may keep the whole folder elsewhere
  const full = join(top, ...rest);
  if (!lstatSync(full, { throwIfNoEntry: false })) return hold(share, '`share` names it, and nothing lies there');
  if (isLink(full)) return hold(share, 'it is a link, and those are not followed');
  const below = (place: string, path: string): void => {
    if (staysBehind(place)) return;
    const it = lstatSync(path, { throwIfNoEntry: false });
    if (it?.isSymbolicLink()) hold(place, 'it is a link, and those are not followed');
    else if (it?.isDirectory()) for (const name of readdirSync(path)) below(`${place}/${name}`, join(path, name));
    else if (it?.isFile()) goes(place);
  };
  below(share, full);
}

/** Does a card above this file say that it stays? */
function staysOf(p: Production): (place: string) => boolean {
  const said = new Map<string, string[]>();
  const cardsOf = (folder: string): string[] => {
    if (!said.has(folder)) said.set(folder, ['card.md', 'department.md'].flatMap((card) => head(page(p, pathOf(`${folder}/${card}`, p.paths)))['stays'] ?? []));
    return said.get(folder)!;
  };
  return (place) => {
    const parts = place.split('/');
    return parts.slice(1).some((_, k) => cardsOf(parts.slice(0, k + 1).join('/')).some((stays) => keptByCard(stays, parts.slice(k + 1).join('/'))));
  };
}

/** What a peer has from its own peers is not passed on. */
const takenFromPeers = (p: Production): Set<string> => new Set(matching(at(p, p.paths.stock), 'kits/peer-*.json').flatMap((list) => {
  const laid = readLaid(page(p, `${p.paths.stock}/${list}`));
  if (!laid) throw new Refused(`${list} in the stock cannot be read, so nobody knows what came from a peer`);
  return Object.keys(laid.files);
}));
