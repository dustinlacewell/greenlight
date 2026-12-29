/**
 * The doors of the departments:
 *   /api/departments                          all departments
 *   /api/departments/<id>                     one, its front and what each part holds
 *   /api/departments/<id>/<part>              one part
 *   /api/departments/research[/<field>]       all fields, or one
 *   /api/departments/page?path=[&of=<id>]     a page, among those of its part
 *   /api/departments/search?q=[&in=<id>]      words in all of it
 */
import { theses } from '../read/studio-know.ts';
import { deptOf, fieldsOf, type Dept } from './house.ts';
import { hitsOf } from './hits.ts';
import { keeper, packed, type Part } from './keep.ts';
import { pageOf } from './page.ts';
import { cardOf, fieldOf } from './research.ts';
import { roomOf, allRooms } from './rooms.ts';
import { saysIn } from './said-in-rooms.ts';
import { shelfOf, thinkingOf } from './shelves.ts';
import { toolsOf } from './tools.ts';
import { talksWith, worksOf } from './works.ts';

const kept = keeper<Part | undefined>(5000);
const fields = async (root: string, ids: string[]) => ({ fields: await Promise.all(ids.map((f) => cardOf(root, f))) });

const PARTS: Record<string, (root: string, d: Dept) => Promise<unknown>> = {
  research: (root, d) => fields(root, d.digs),
  handbook: (root, d) => shelfOf(root, d, 'handbook'),
  techniques: (root, d) => shelfOf(root, d, 'techniques'),
  masters: (root, d) => shelfOf(root, d, 'masters'),
  thinking: thinkingOf,
  tools: async (root, d) => ({ shelves: toolsOf(root, d) }),
  work: async (root, d) => ({ works: await worksOf(root, d) }),
  talks: async (root, d) => ({ says: await saysIn(root, d), orders: talksWith(root, d) }),
};

async function make(root: string, [first, second]: string[], q: URLSearchParams): Promise<unknown> {
  if (!first) return allRooms(root);
  if (first === 'page') return pageOf(root, q.get('path') ?? '', q.get('of') ?? undefined);
  if (first === 'side-by-side') return theses(root);
  if (first === 'research') return second ? fieldOf(root, second) : { ...(await fields(root, fieldsOf(root))), across: !!theses(root).whole };
  const d = deptOf(root, first === 'search' ? q.get('in') ?? '' : first);
  if (first === 'search') return hitsOf(root, q.get('q') ?? '', d);
  if (!d) return;
  return second ? (Object.hasOwn(PARTS, second) ? PARTS[second](root, d) : undefined) : roomOf(root, d);
}

/** An address that cannot be read names nothing. */
const said = (part: string): string => { try { return decodeURIComponent(part); } catch { return '\0'; } };

export async function departmentsAnswer(root: string, url: URL): Promise<Part | undefined> {
  const names = url.pathname.split('/').slice(3).map(said).filter(Boolean);
  if (names.length > 2) return;
  const answer = () => make(root, names, url.searchParams).then((value) => (value === undefined ? undefined : packed(value)));
  // Every letter typed is another question: those are not held.
  return names[0] === 'search' ? answer() : kept(`${root}|${url.pathname}${url.search}`, answer);
}
