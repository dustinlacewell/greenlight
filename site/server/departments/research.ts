/** The fields of knowledge: their best finds, and all their pages by chapter. */
import { DIR, short } from '../../shared/folders.ts';
import { front } from '../read/studio-parse.ts';
import { list, read } from '../read/studio-disk.ts';
import { thesisOf } from '../read/studio-thesis.ts';
import { bestOf, forVisitors, type Best } from './best.ts';
import { keeper } from './keep.ts';
import { leavesOf } from './leaves.ts';
import { places } from './links.ts';
import type { Leaf } from './search.ts';
import type { Field, FieldCard, FieldName, Find, PageLine, Shelf } from './shapes.ts';
import { cut, firstSentence, nameOf, upper } from './words.ts';

/** Where the page lies in its field. */
const inField = (path: string) => short(path).split('/').slice(2).join('/');
/** Pages about the whole field stand apart from its chapters. */
const WHOLE = /^(thesis|[ab]-best|[ab]-against-[ab])$/;

/** "a/lenses/x.md" and "b/lenses/y.md" stand in one chapter: the reader looks for a thing, not for who wrote it. Pure. */
export function chaptersOf(pages: PageLine[]): Shelf[] {
  const by = new Map<string, PageLine[]>();
  for (const page of pages) {
    const parts = inField(page.path).replace(/^[ab]\//, '').split('/');
    const key = parts.length > 1 ? parts[0] : '';
    by.set(key, [...(by.get(key) ?? []), page]);
  }
  return [...by].map(([key, own]) => ({ name: key ? nameOf(key) : 'Across the field', pages: own.sort((a, b) => a.title.localeCompare(b.title)) }))
    .sort((a, b) => +(a.name === 'Across the field') - +(b.name === 'Across the field') || a.name.localeCompare(b.name));
}

export const line = ({ path, title, what }: Leaf): PageLine => ({ path, title, ...(what ? { what: upper(what) } : {}) });
const wholePage = (path: string) => WHOLE.test(inField(path).replace(/\.md$/, ''));

function bests(root: string, field: string): Best[][] {
  return ['a', 'b'].map((who) => {
    const text = read(root, `${DIR.knowledge}/${field}/${who}-best.md`);
    return text === undefined ? [] : bestOf(front(text).body).map((b) => ({ ...b, from: `${DIR.knowledge}/${field}/${who}-best.md`, at: b.at?.replace(/^[ab]\//, '') }));
  });
}
/** A find leads to its page, and where that is not there to the list it stands in. */
function findsOf(root: string, field: string, many: number, pages: Set<string>): Find[] {
  return forVisitors(bests(root, field), many).map((b) => {
    const path = (b.at && places(b.at, b.from!).find((p) => pages.has(p))) || b.from;
    return { name: b.name, says: cut(firstSentence(b.rest, 240), 240), ...(path ? { path } : {}) };
  });
}

const cards = keeper<FieldCard>(60_000);
/** A field in a few lines. It opens every page of the field once; later its pages are held. */
export const cardOf = (root: string, field: string): Promise<FieldCard> => cards(`${root}|${field}`, async () => {
  const pages = await leavesOf(root, `${DIR.knowledge}/${field}`);
  return { id: field, name: nameOf(field), pages: pages.length, finds: findsOf(root, field, 3, new Set(pages.map((p) => p.path))) };
});
export const fieldName = async (root: string, field: string): Promise<FieldName> => {
  const { id, name, pages } = await cardOf(root, field);
  return { id, name, pages };
};

export async function fieldOf(root: string, field: string): Promise<Field | undefined> {
  if (!list(root, DIR.knowledge).folders.includes(field)) return;
  const pages = await leavesOf(root, `${DIR.knowledge}/${field}`);
  const thesis = read(root, `${DIR.knowledge}/${field}/thesis.md`);
  const claim = thesis && thesisOf(front(thesis).body).claim.replace(/[*`]/g, '');
  return {
    id: field, name: nameOf(field), pages: pages.length,
    ...(claim ? { claim: { says: claim, path: `${DIR.knowledge}/${field}/thesis.md` } } : {}),
    finds: findsOf(root, field, 8, new Set(pages.map((p) => p.path))),
    about: pages.filter((p) => wholePage(p.path) && !p.path.endsWith('/thesis.md')).map(line),
    chapters: chaptersOf(pages.filter((p) => !wholePage(p.path)).map(line)),
  };
}
