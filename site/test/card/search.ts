/** Walks through every state a small world can reach, the shortest ways first, and says what is wrong in one of them. */
import { type Cast, moves, nameOf, onTheCard, read, start, ticket, tidy, type Tools, type World } from './world.ts';

export interface Found { states: number; steps: number; wrong?: string; way?: string[] }

/** What must hold in each state by itself. */
function wrongIn(w: World): string | undefined {
  const at = w.programs.map((p, i) => ({ p, i })).filter(({ p }) => onTheCard(p));
  const groups = new Set(at.map(({ p, i }) => p.inside ?? ticket(w, i)));
  if (groups.size > 1 || at.filter(({ p }) => p.inside === undefined).length > 1) return `two on the card: ${at.map(({ i }) => nameOf(i)).join(' and ')}`;
  for (const { p, i } of at) {
    const stands = p.inside ? w.page?.within.some((x) => x.ticket === ticket(w, i)) || (w.page?.is === 'going' && w.page.ticket === ticket(w, i)) : w.page?.is === 'going' && w.page.ticket === ticket(w, i);
    if (!stands) return `the turn of ${nameOf(i)} has ended without its word`;
  }
  return undefined;
}

/** What must hold for whoever is in one of `at`: a state from which one of the others can be reached. */
interface Hope { at: (w: World) => boolean; by: 'good' | 'own'; wrong: (w: World) => string }

const waits = (w: World, p: number): boolean => w.programs[p].alive && ['asks', 'leaves'].includes(w.programs[p].phase);
const isDead = (w: World): boolean => !!w.page && ![...w.page.programs, ...w.page.within.map((x) => x.program)].some((p) => w.programs[p.process].alive);
const HOPES: Hope[] = [
  // Whoever waits can come to the card, or be told that nobody wants it any more, while nobody dies, gives up or comes anew.
  ...[0, 1, 2, 3, 4, 5].map((p): Hope => ({ at: (w) => waits(w, p), by: 'good', wrong: () => `${nameOf(p)} waits and can never come to the card` })),
  // The turn of the dead ends by what the broker does alone.
  { at: isDead, by: 'own', wrong: (w) => `the turn of ${w.page!.ticket} stays, though all its programs are dead` },
];

export function search(tools: Tools, cast: Cast, most = Infinity): Found {
  const seen = new Map<string, number>(), worlds: string[] = [], from: number[] = [], how: string[] = [], open: number[] = [];
  const back = { good: [] as number[][], own: [] as number[][] };
  let steps = 0;
  const way = (i: number): string[] => (i <= 0 ? [] : [...way(from[i]), how[i]]);
  const found = (i: number, wrong: string): Found => ({ states: worlds.length, steps, wrong, way: way(i) });
  const add = (w: string, parent: number, name: string): number => {
    const known = seen.get(w);
    if (known !== undefined) return known;
    const i = worlds.push(w) - 1;
    seen.set(w, i);
    [from[i], how[i], back.good[i], back.own[i]] = [parent, name, [], []];
    return i;
  };
  add(tidy(start(cast)), -1, '');
  for (let i = 0; i < worlds.length; i++) {
    const w = read(worlds[i]), wrong = wrongIn(w);
    if (wrong) return found(i, wrong);
    if (worlds.length > most) throw new Error(`more than ${most} states`);
    open[i] = HOPES.reduce((bits, hope, k) => bits | (hope.at(w) ? 1 << k : 0), 0);
    for (const m of moves(w, tools, cast)) {
      steps++;
      const to = add(m.to, i, m.name);
      if (m.good) back.good[to].push(i); // kept backwards: from where one comes here
      if (m.own) back.own[to].push(i);
    }
  }
  for (const [k, hope] of HOPES.entries()) {
    const can = reaching(back[hope.by], open.flatMap((bits, i) => (bits & (1 << k) ? [] : [i]))), stuck = can.indexOf(0);
    if (stuck >= 0) return found(stuck, hope.wrong(read(worlds[stuck])));
  }
  return { states: worlds.length, steps };
}

/** All states from which one of `goals` can be reached. */
function reaching(back: number[][], goals: number[]): Uint8Array {
  const yes = new Uint8Array(back.length), left = [...goals];
  for (const g of goals) yes[g] = 1;
  while (left.length) for (const i of back[left.pop()!]) if (!yes[i]) { yes[i] = 1; left.push(i); }
  return yes;
}
