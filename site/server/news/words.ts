/**
 * What a maker is handed of the board between its steps (docs/formats/news.md): from the posts and comments, what it has
 * heard, and who it is. Pure.
 */
import { PATRON } from '../../../core/formats/feed.ts';
import { type FeedEvent } from '../../shared/feed.ts';

export interface Posted extends FeedEvent { /** AREA/PIECE */ place: string }
export interface Me { name: string; departments: string[]; follows: string[] }
export interface News {
  text: string;
  /** what counts as heard now */
  ids: string[];
  /** those of them that wake one who sleeps: a call by name, a new film */
  wakes: string[];
}

/** called, to me and lead: the whole words. post and said: one line. */
export type Why = 'called' | 'to me' | 'lead' | 'post' | 'said';

const LEADS = [PATRON, 'director'];
const FILM = /\.(mp4|webm|mov|m4v)$/i;
const SHORT = 160;

export const named = (words: string, names: string[]): boolean => names.some((n) => new RegExp(`(?<![\\w@])@${n}(?![\\w-])`, 'i').test(words));
const isFilm = (e: FeedEvent): boolean => FILM.test(e.file ?? '');

export function whyFor(e: Posted, me: Me, byId: Map<string, Posted>): Why | undefined {
  if (e.who === me.name || (e.what !== 'post' && e.what !== 'comment')) return undefined;
  if (named(e.words, [me.name, ...me.departments])) return 'called';
  const mine = (id?: string) => !!id && byId.get(id)?.who === me.name;
  if (e.what === 'comment' && (mine(e.to) || mine(e.of))) return 'to me';
  if (!me.follows.includes(e.place)) return undefined;
  if (e.what === 'post') return 'post';
  return LEADS.includes(e.who) ? 'lead' : 'said';
}

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const shortened = (words: string) => (words.length > SHORT ? `${words.slice(0, SHORT - 4).replace(/\s+\S*$/, '')} ...` : words);
const kindOf = (e: FeedEvent) => (isFilm(e) ? 'film' : e.kind ?? 'post');
const sentence = (words: string) => (/[.!?]$/.test(words) ? words : `${words}.`);

/** Files by their path, never the picture itself. */
const files = (e: FeedEvent) => [e.file, ...(e.pictures ?? [])].filter(Boolean).join(' ');
const tail = (e: FeedEvent) => [
  e.touches?.length ? `Touches: ${sentence(e.touches.join(', '))}` : '',
  e.asks ? `Asks: ${sentence(e.asks)}` : '',
].filter(Boolean).join(' ');

/** `departmentOf`: of the one who wrote, where it is known. */
function line(e: Posted, why: Why, byId: Map<string, Posted>, departmentOf: (who: string) => string | undefined): string {
  const who = (name: string) => capital(departmentOf(name) ?? name);
  const under = e.of ? byId.get(e.of) : undefined;
  if (why === 'post') return [`${who(e.who)}, new ${kindOf(e)}: "${e.words}"`, tail(e), `(${e.id})`, files(e)].filter(Boolean).join(' ');
  if (why === 'said') return `${who(e.who)} on ${under ? `${who(under.who)}'s ${kindOf(under)}` : 'a post'}: "${shortened(e.words)}" (${e.id})`;
  const does = why === 'called' ? 'calls you' : why === 'to me' ? 'answers you' : 'says';
  const where = e.of ? `${e.id}, under ${e.of}` : e.id;
  return [`${who(e.who)} ${does}, on ${e.place} (${where}):`, e.words, tail(e), files(e)].filter(Boolean).join('\n');
}

/** `events`: of all pieces, oldest first. Nothing new: nothing at all. */
export function newsFor(events: Posted[], me: Me, heard: ReadonlySet<string>, departmentOf: (who: string) => string | undefined = () => undefined): News | undefined {
  const byId = new Map(events.map((e) => [e.id, e]));
  const found = events.flatMap((e) => {
    const why = heard.has(e.id) ? undefined : whyFor(e, me, byId);
    return why ? [{ e, why }] : [];
  });
  if (!found.length) return undefined;
  return {
    text: [`News from the board of your shot. One in full: greenlight feed open ${me.name} ID`, ...found.map(({ e, why }) => line(e, why, byId, departmentOf))].join('\n'),
    ids: found.map(({ e }) => e.id),
    wakes: found.filter(({ e, why }) => why === 'called' || (why === 'post' && isFilm(e))).map(({ e }) => e.id),
  };
}
