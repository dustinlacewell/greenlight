/** The accounts as the site shows and changes them. Each is asked for in the background; the list itself answers at once. */
import { randomBytes } from 'node:crypto';
import { readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { MOST_NAME, STANDARD, accountsWith, type Account, type Accounts, type Checked } from '../../shared/accounts.ts';
import type { Standing } from '../../shared/director.ts';
import { Refused } from '../../../core/refused.ts';
import type { Told } from './ask.ts';
import { readInUse, readList, writeInUse, writeList, type Listed } from './file.ts';
import { cleaned, samePlace, shown, signInLine, standardFolder } from './places.ts';

const FRESH = 5 * 60_000;
/** After no answer it is asked again sooner. */
const AGAIN = 60_000;
/** Numbers older than this say nothing any more. */
const OLD = 60 * 60_000;
/** Names in a folder Claude Code has worked in. Only the names are looked at. */
const MARKS = ['.claude.json', 'settings.json', 'projects', 'sessions'];
interface Known { told?: Told; at: number; tried: number; going?: Promise<void> }

const isFolder = (path: string): boolean => !!statSync(path, { throwIfNoEntry: false })?.isDirectory();
function claudes(path: string): boolean {
  const names = readdirSync(path);
  return !names.length || names.some((name) => MARKS.includes(name));
}

export interface Parts { root: string; ask(folder: string | undefined): Promise<Told>; now?: () => number; home?: string; env?: Record<string, string | undefined> }
export function accountsOf({ root, ask, now = Date.now, home = homedir(), env = process.env }: Parts) {
  const known = new Map<string, Known>();
  const standard = standardFolder(env, home);
  /** Nothing for one from outside. */
  const placeOf = (one: Listed) => (one.outside ? undefined : one.folder ?? standard);

  function look(one: Listed): Promise<void> {
    const mine = known.get(one.id) ?? { at: -Infinity, tried: -Infinity };
    known.set(one.id, mine);
    return mine.going ??= (async () => {
      try {
        const told = await ask(one.folder);
        // What was known of the plan holds for a while where only that did not come.
        mine.told = told.state === 'signed-in' && !told.limits && mine.told?.limits ? { ...told, limits: mine.told.limits } : told;
        if (told.limits || told.state !== 'signed-in') mine.at = now();
      } catch { mine.told = { state: 'unknown', ...(mine.told?.limits ? { limits: mine.told.limits } : {}) }; }
      mine.tried = now();
      mine.going = undefined;
    })();
  }
  function isDue(one: Listed): boolean {
    const mine = known.get(one.id);
    return !one.outside && (!mine || (!mine.going && now() - mine.tried >= (mine.told?.state === 'unknown' ? AGAIN : FRESH)));
  }
  function show(one: Listed): Account {
    const place = placeOf(one);
    if (place === undefined) return { id: one.id, name: one.name, folder: '', outside: one.outside, inUse: false, state: 'outside' };
    const { told, at = 0, going } = known.get(one.id) ?? {};
    const state = isFolder(place) || !one.folder ? told?.state ?? 'unknown' : 'gone';
    const limits = state !== 'signed-out' && state !== 'gone' && told?.limits && now() - at < OLD ? told.limits : undefined;
    return {
      id: one.id, name: one.name, folder: shown(place, home), ...(one.id === STANDARD ? { fixed: true as const } : {}), inUse: false, state,
      ...(state === 'signed-out' ? { command: signInLine(one.folder) } : {}), ...(limits ? { limits, limitsAt: at } : {}), ...(going ? { looking: true as const } : {}),
    };
  }
  /** `standing`: what the director's program tells; without a word from it, what stands on the disk. */
  function all(standing: Pick<Standing, 'account'>, looks = false): Accounts {
    const list = readList(root);
    if (looks) for (const one of list) if (isDue(one) && (!one.folder || isFolder(one.folder))) void look(one);
    return accountsWith({ accounts: list.map(show) }, { account: standing.account ?? { id: readInUse(root).id } });
  }
  const one = (id: unknown): Listed => readList(root).find((a) => a.id === id) ?? (() => { throw new Refused('there is no such account'); })();
  function nameIn(v: unknown, id?: string): string {
    const name = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
    if (!name) throw new Refused('an account needs a name');
    if (name.length > MOST_NAME) throw new Refused(`a name has at most ${MOST_NAME} signs`);
    if (readList(root).some((a) => a.id !== id && a.name.toLowerCase() === name.toLowerCase())) throw new Refused('another account has that name');
    return name;
  }
  /** The file in which the program of one from outside writes down each call; without one the page shows none. It need not be there yet. */
  function journalIn(typed: unknown): { journal?: string } {
    if (typeof typed !== 'string' || !typed.trim()) return {};
    const journal = cleaned(typed, home);
    if (!journal) throw new Refused('that is not a whole path to a file');
    if (isFolder(journal)) throw new Refused('that is a folder. Name the file of the journal');
    return { journal };
  }
  /** What can be seen without asking Claude Code. */
  function atPlace(typed: unknown): { answer: Checked['answer']; folder: string; name?: string } {
    const folder = typeof typed === 'string' ? cleaned(typed, home) : undefined;
    if (!folder) throw new Refused('that is not a whole path to a folder');
    const there = readList(root).find((a) => { const place = placeOf(a); return place !== undefined && samePlace(place, folder); });
    if (there) return { answer: 'on-list', folder, name: there.name };
    return { answer: !isFolder(folder) ? 'missing' : claudes(folder) ? 'found' : 'not-claude', folder };
  }
  const NOT: Record<string, string> = { missing: 'there is no such folder', 'not-claude': 'Claude Code never worked in that folder', 'on-list': 'that folder is on the list already' };

  return {
    all, one,
    async check(typed: unknown): Promise<Checked> {
      const { answer, folder, name } = atPlace(typed);
      const seen = { folder: shown(folder, home), ...(name ? { name } : {}) };
      if (answer !== 'found') return { answer, ...seen };
      const { state } = await ask(folder).catch(() => ({ state: 'unknown' }));
      return state === 'signed-out' ? { answer: 'signed-out', ...seen, command: signInLine(folder) } : { answer, ...seen };
    },
    add(name: unknown, typed: unknown): void {
      const { answer, folder } = atPlace(typed);
      if (NOT[answer]) throw new Refused(NOT[answer]);
      const fresh: Listed = { id: `a-${randomBytes(4).toString('hex')}`, name: nameIn(name), folder };
      writeList(root, [...readList(root), fresh]);
      void look(fresh);
    },
    addOutside(name: unknown, journal?: unknown): void {
      writeList(root, [...readList(root), { id: `a-${randomBytes(4).toString('hex')}`, name: nameIn(name), outside: journalIn(journal) }]);
    },
    /** `journal`: of one from outside; left out, it stays as it is, and empty, there is none any more. */
    change(id: unknown, { name, journal }: { name: unknown; journal?: unknown }): void {
      const { id: mine, outside } = one(id);
      const next = { name: nameIn(name, mine), ...(outside ? { outside: journal === undefined ? outside : journalIn(journal) } : {}) };
      writeList(root, readList(root).map((a) => (a.id === mine ? { ...a, ...next } : a)));
      // Both stand with the one in use too, for those who have no list.
      if (next.outside && readInUse(root).id === mine) writeInUse(root, { id: mine, outside: { name: next.name, ...next.outside } });
    },
    remove(id: unknown, standing: Pick<Standing, 'account'>): void {
      const { id: mine } = one(id);
      if (mine === STANDARD) throw new Refused('the standard login stays on the list');
      if ((standing.account?.id ?? readInUse(root).id) === mine || readInUse(root).id === mine) throw new Refused('the director runs on this account. Switch to another one first');
      if (standing.account?.waiting?.to === mine) throw new Refused('the director is on its way to this account');
      writeList(root, readList(root).filter((a) => a.id !== mine));
      known.delete(mine);
    },
    /** Whether a switch to it can begin, as far as that is known without asking. */
    ready(id: unknown): Listed {
      const mine = one(id);
      const { state } = show(mine);
      if (state === 'gone') throw new Refused('its folder is not there any more');
      return mine;
    },
  };
}
export type AccountList = ReturnType<typeof accountsOf>;
