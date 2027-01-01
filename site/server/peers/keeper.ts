/**
 * The one program that talks with the peers of a production: it answers them, looks at their shelves and brings their pages
 * into the cache (docs/formats/peers.md). It touches the network only while there is a peer over it, or an open invitation.
 */
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { calledOf, inviteLine, keyIn, peerNameOf, readInvite, withKey } from '../../../core/formats/peers.ts';
import { oneLine } from '../../../core/formats/kits.ts';
import { MOST, readShelf, type OnShelf, type Shelf } from '../../../core/formats/shelf.ts';
import { first } from '../../../core/formats/text.ts';
import { homeOf, lackedOf, lookAt, peersOf, seen, setPeers, type Peer } from '../../../core/peers/known.ts';
import type { Asked } from '../../../core/peers/line.ts';
import { houseOf } from '../../../core/peers/shelf.ts';
import { at, openProduction, type Places, type Production } from '../../../core/production.ts';
import { Refused } from '../../../core/refused.ts';
import { markOfData, markOfWords } from '../../../core/store/files.ts';
import { writeWhole } from '../../../core/store/whole.ts';
import type { Live } from '../../shared/peers.ts';
import { callsOf } from './calls.ts';
import { doorstepOf } from './doorstep.ts';
import type { House } from './house.ts';
import { ownIn } from './own.ts';
import { within } from './talk.ts';
import { Away, Missing, SaidNo, type Begin, type Transport } from './transport.ts';

/** bytes of a shelf; of all the pages of one peer together */
const MOST_SHELF = 32_000_000;
const MOST_WORDS = 200_000_000;
/** ms: longer than this between two ticks, and this computer slept */
const SLEPT = 60_000;
/** ms: until a transport that did not come about is tried again */
const REST = 60_000;
/** ms: how long a command waits for a peer that was away a moment ago */
const MOMENT = 5000;
const NEEDS_A_NAME = 'Say how the other one shall see you: a name with letters from a to z, or digits.';

type NetPeer = Peer & { key: string };
export interface Parts { root: string; places: Places; folder: string; house: House; begin: Begin; now(): Date; random(size: number): Uint8Array }

export function keeperOf({ root, places, folder, house, begin, now, random }: Parts) {
  const own = ownIn(folder, { now, random });
  const open = (): Production => openProduction(root, places);
  const overNet = (p = open()): NetPeer[] => peersOf(p).filter((peer): peer is NetPeer => !!peer.key);
  const isPeer = (key: string): boolean => overNet().some((peer) => peer.key === key);
  const time = (): number => now().getTime();

  let transport: Transport | undefined;
  let starting: Promise<Transport> | undefined;
  /** why there is none */
  let trouble: { words: string; until: number } | undefined;
  let ticked = 0;
  let over = false;
  /** the last to come in by an invitation, so that the page of the invitation finds them */
  const joined = new Map<string, string>();
  /** those whose invitation we are using now */
  const joining = new Set<string>();

  // ---- who calls

  const doorstep = doorstepOf({
    now, knows: isPeer, join: (key, password, name) => inTurn(() => letIn(key, password, name)),
    async shelf(key) {
      // It could not ask for this if it had not noted us: our answer arrived, and the line is used up.
      own.over((one) => one.key === key);
      calls.spoke(key);
      return (await house.ours()).shelf;
    },
    file: (mark) => houseOf(open(), async () => (await house.quickly()).shelf).file(mark),
    news: (key) => calls.news(key),
  });
  const calls = callsOf({ now, serve: doorstep.serve });

  /** Two guests with one line come one after the other. */
  let turn: Promise<unknown> = Promise.resolve();
  function inTurn<T>(job: () => Promise<T>): Promise<T> {
    const mine = turn.then(job);
    turn = mine.catch(() => {});
    return mine;
  }
  async function letIn(key: string, password: unknown, name: unknown): Promise<string | undefined> {
    const invitation = own.welcomes(password, key);
    if (!invitation) return undefined;
    own.usedBy(invitation.id, key);
    joined.set(invitation.id, await note(key, typeof name === 'string' ? first(name, 200) : ''));
    return invitation.as;
  }
  /** Writes the peer down, and gives the name it has here: one we know keeps its own. */
  async function note(key: string, theirs: string): Promise<string> {
    const wanted = peerNameOf(theirs) || 'peer';
    let name = wanted;
    await setPeers(open(), (peers) => {
      const before = Object.entries(peers).find(([, written]) => keyIn(written) === key);
      name = before?.[0] ?? wanted;
      for (let n = 2; !before && Object.hasOwn(peers, name); n++) name = `${wanted}-${n}`;
      return before ? peers : { ...peers, [name]: withKey(key) };
    });
    calls.soon(key);
    return name;
  }

  // ---- the way out

  function reach(): Promise<Transport> {
    if (transport) return Promise.resolve(transport);
    if (trouble && trouble.until > time()) return Promise.reject(new Refused(trouble.words));
    return starting ??= start().finally(() => { starting = undefined; });
  }
  async function start(): Promise<Transport> {
    let late = false;
    try {
      const begun = begin(own.secret()).then((it) => { if (late || over) it.close(); return it; });
      transport = await within(30_000, begun, () => { late = true; });
      trouble = undefined;
      transport.listen((link) => { if (isPeer(link.key)) calls.hold(link); else doorstep.meet(link); });
      return transport;
    } catch (e) {
      const words = e instanceof Missing || (e instanceof Refused && !(e instanceof Away)) ? e.message : 'This computer cannot open a way to other computers now. It is tried again by itself.';
      trouble = { words, until: time() + REST };
      throw new Refused(words);
    }
  }

  // ---- looking at them

  const asked = async (peer: NetPeer, question: object, most: number): Promise<Uint8Array> => calls.ask(await reach(), peer.key, question, most);
  /** Fetched before and whole: it is not fetched again. */
  async function bring(p: Production, peer: NetPeer, { path, mark, size }: OnShelf, into: string): Promise<string> {
    const lies = at(p, homeOf(p, peer), into, mark);
    if (existsSync(lies) && markOfWords(lies) === mark) return lies;
    const data = Buffer.from(await asked(peer, { ask: 'file', mark }, size).catch((e) => {
      throw e instanceof SaidNo ? new Refused(`${path} was changed there at this moment. Ask again.`) : e;
    }));
    if (markOfData(data) !== mark) throw new Refused(`what came as ${path} does not fit its mark`);
    writeWhole(lies, data);
    return lies;
  }
  async function shelfOf(peer: NetPeer): Promise<Shelf> {
    const data = Buffer.from(await asked(peer, { ask: 'shelf' }, MOST_SHELF)).toString('utf8');
    let said: unknown;
    try { said = JSON.parse(data); } catch { /* it is no shelf, and readShelf says so */ }
    return readShelf(said);
  }
  const look = (peer: NetPeer): Promise<void> => calls.look(peer.key, async () => {
    const shelf = await shelfOf(peer);
    const p = open();
    const lacked = lackedOf(p, peer, shelf);
    if (lacked.reduce((sum, { size }) => sum + size, 0) > MOST_WORDS) throw new Refused(`its pages are larger than ${MOST_WORDS / 1e6} MB together`);
    const came = new Map<string, string>();
    for (const file of lacked) came.set(file.mark, await bring(p, peer, file, 'came'));
    if (!isPeer(peer.key)) return; // removed meanwhile: nothing of it is laid down any more
    await lookAt({ production: p, now }, peer, houseOfCame(shelf, came));
    rmSync(at(p, homeOf(p, peer), 'came'), { recursive: true, force: true });
  });

  function named(name: unknown): NetPeer {
    const found = overNet().find((peer) => peer.name === name);
    if (!found) throw new Refused('There is no such peer over the network.');
    return found;
  }
  const quietly = (peer: NetPeer): void => { void look(peer).catch(() => { /* its row says it */ }); };

  let shared: string | undefined;
  /** Whoever is there hears that we share something else now, whichever program changed it. One who does not hear it looks later by itself. */
  function tellOfShare(peers: NetPeer[]): void {
    const now = JSON.stringify(house.share());
    if (shared !== undefined && shared !== now) for (const peer of peers) if (calls.of(peer.key)?.here) asked(peer, { ask: 'news' }, 100).catch(() => {});
    shared = now;
  }

  const deeds = {
    async invite({ as }: Asked['invite']['given']): Promise<Asked['invite']['answer'] & { id: string }> {
      const { key } = await reach();
      const { password, invitation } = own.invite(nameOfOurs(as));
      return { id: invitation.id, line: inviteLine({ key, password }), until: new Date(invitation.until).toISOString() };
    },
    async withdraw({ id }: { id: string }): Promise<object> { own.over((one) => one.id === id); return {}; },
    async join({ line, as }: Asked['join']['given']): Promise<Asked['join']['answer']> {
      const { key, password } = readInvite(String(line));
      const name = nameOfOurs(as);
      const way = await reach();
      if (key === way.key) throw new Refused('This is your own invite. Send it to the other one.');
      joining.add(key);
      const said = await calls.ask(way, key, { ask: 'join', password, name }, 2000).catch((e) => {
        if (e instanceof SaidNo) throw new Refused('This invite is not good any more. Ask for a new one.');
        throw e instanceof Away ? new Refused("The other one's Greenlight cannot be reached. It has to run while you connect. Try again when it does.") : new Refused('What answered is no Greenlight that this one understands.');
      }).finally(() => joining.delete(key));
      let theirs: unknown;
      try { theirs = (JSON.parse(Buffer.from(said).toString('utf8')) as { name?: unknown }).name; } catch { /* it has no name then */ }
      const noted = await inTurn(() => note(key, typeof theirs === 'string' ? first(oneLine(theirs), 200) : ''));
      quietly(named(noted));
      return { name: noted };
    },
    async look({ peer: name, soft }: Asked['look']['given']): Promise<object> {
      const peer = named(name);
      const state = calls.of(peer.key);
      if (soft && state?.trouble && !state.here) throw new Refused(wordsOf(peer.name, state.trouble, state.words));
      // Somebody waits at a command: one we know to be away gets only a moment, and the look goes on without them.
      const looks = state?.trouble && !state.here ? within(MOMENT, look(peer), () => { /* it goes on */ }) : look(peer);
      await looks.catch((e) => { const now = calls.of(peer.key); throw new Refused(now?.trouble ? wordsOf(peer.name, now.trouble, now.words) : (e as Error).message); });
      return {};
    },
    async file({ peer: name, mark }: Asked['file']['given']): Promise<Asked['file']['answer']> {
      const [p, peer] = [open(), named(name)];
      const file = seen(p, peer)?.shelf.files.find((one) => one.mark === mark);
      if (!file || file.size > MOST.file) throw new Refused('No such file is on its shelf.');
      return { path: await bring(p, peer, file, 'fetched').catch((e) => { throw e instanceof Away ? new Refused(wordsOf(peer.name, 'away')) : e; }) };
    },
    async live(): Promise<Live> {
      return {
        name: own.name(),
        ...(trouble ? { trouble: trouble.words } : {}),
        invites: own.open().filter((one) => !one.key).map(({ id, until }) => ({ id, until })),
        joined: Object.fromEntries(joined),
        peers: Object.fromEntries(overNet().map(({ name, key }) => {
          const it = calls.of(key);
          return [name, { here: !!it?.here, ...(it?.last ? { last: it.last } : {}), ...(it?.trouble && !it.here ? { trouble: it.trouble, words: wordsOf(name, it.trouble, it.words) } : {}) }];
        })),
      };
    },
  };
  function nameOfOurs(as?: string): string {
    const name = oneLine(String(as ?? '') || own.name()).slice(0, 40);
    if (!peerNameOf(name)) throw new Refused(NEEDS_A_NAME);
    own.callUs(name);
    return name;
  }

  return {
    /** What the page and the commands ask, over the line of this computer. */
    async answer(what: string, given: unknown): Promise<unknown> {
      if (!Object.hasOwn(deeds, what)) throw new Refused('The program that talks with the peers does not know this. It is another version: start the site again.');
      return deeds[what as keyof typeof deeds]((given ?? {}) as never);
    },
    /** Every few seconds: the settings are read anew, for a command may have changed them. */
    async tick(): Promise<void> {
      const slept = !!ticked && time() - ticked > SLEPT;
      ticked = time();
      const peers = overNet();
      calls.only(new Set([...peers.map((peer) => peer.key), ...joining]));
      if (!peers.length && !own.open().length && !joining.size) { transport?.close(); transport = undefined; trouble = undefined; return; }
      if (slept) calls.anew();
      await reach().catch(() => { /* the page says it */ });
      tellOfShare(peers);
      if (transport) for (const peer of peers) if (calls.isDue(peer.key)) quietly(peer);
    },
    end(): void { over = true; calls.only(new Set()); transport?.close(); transport = undefined; },
  };
}
export type Keeper = ReturnType<typeof keeperOf>;

const houseOfCame = (shelf: Shelf, came: ReadonlyMap<string, string>) => ({
  shelf: async () => shelf,
  file: async (mark: string) => {
    const path = came.get(mark);
    if (!path) throw new Refused('a page of ours was changed at this moment');
    return readFileSync(path);
  },
});

function wordsOf(name: string, trouble: 'away' | 'unknown' | 'bad', words = ''): string {
  const theirs = `${calledOf(name)}'s Greenlight`;
  if (trouble === 'away') return `${theirs} is not running. It connects by itself when it is.`;
  if (trouble === 'unknown') return `${theirs} does not know this one any more. Ask for a new invite.`;
  return `What ${calledOf(name)} sent cannot be used: ${first(oneLine(words), 200)}`;
}
