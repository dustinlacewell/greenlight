/** What the film says of one file: its name, its place, what was said of it, and the versions beside it. Pure. */
import type { Choice, Entry, Media, State } from '../../shared/types.ts';
import type { Card } from '../deck/cards.ts';
import { optionName } from '../deck/naming.ts';
import type { Index } from '../film-index.ts';
import { plainTitle } from '../../shared/plain-title.ts';
import { saidSomething } from '../../shared/marked.ts';
import { kindOfPath } from '../shot/kind.ts';
import { titleOf } from '../ui/title.ts';

const OPTION = /^option\s+([1-9])[^:.]*[:.]\s*/i;
/** A card of options, folded: it has the file of the best one, and is about them all. */
const CARD = /^[1-9] (?:loved|liked|mixed|refused)\b/;
const LONG = 60;

export interface FileFacts {
  media: Media;
  name: string;
  /** the shot, or the scene where no shot holds it, or the film */
  thing: string;
  shown?: Entry;
  /** what they said of it, newest first */
  said: Entry[];
  /** the other versions they were shown, newest first */
  versions: Media[];
}

export function mediaOf(file: string, index: Index, ts = 0): Media {
  return index.shotWithFile(file)?.media.find((m) => m.path === file)
    ?? index.scenes.flatMap((c) => c.shelf).find((m) => m.path === file)
    ?? { path: file, kind: kindOfPath(file), mtime: ts, size: 0 };
}

const showingOf = (file: string, index: Index) => index.talk('film').find((e) => e.kind === 'shown' && e.file === file);

const titledOf = (file: string, index: Index) => index.talk('film').map((e) => (e.file === file ? plainTitle(e.title) : undefined)).find(Boolean);

/** By the first words it was shown with: "Option 2: Ropes", "QUAY at full size". Else by the name it has on the page of verdicts, or by where it lies. */
export function nameOfFile(file: string, index: Index): string {
  const note = showingOf(file, index)?.body.replace(/^\([^)]*\)\s*/, '') ?? '';
  const option = OPTION.exec(note);
  const name = optionName(option ? note.slice(option[0].length) : note);
  if (option) return name && name.length <= LONG ? `Option ${option[1]}: ${name}` : `Option ${option[1]}`;
  return name && name.length <= LONG ? name : titledOf(file, index) ?? titleOf(file, index);
}

/** Nothing is known of it but what kind of file it is. */
export const nameless = (name: string): boolean => /^A (film|sound|picture)$/.test(name);

/**
 * The files one thing they said is about: the one it names; else, where the hour is known, what they were last shown of
 * that thing before it. An option stands for its whole choice.
 */
export function spokenOf(e: Entry, index: Index, choices: Choice[]): string[] {
  const named = e.file ?? e.note?.file;
  if (named && !(e.note && CARD.test(e.body))) return [named];
  // On several at once; a folder stands for more than a line can name.
  const several = e.note?.files?.filter((f) => !f.endsWith('/'));
  if (several?.length) return several;
  const last = named ?? (e.when.length > 10 ? index.talk('film').filter((x) => x.kind === 'shown' && !!x.file && x.ts <= e.ts && x.links.includes(e.links[0]))
    .sort((a, b) => b.ts - a.ts)[0]?.file : undefined);
  if (!last) return [];
  return choices.find((c) => c.ts <= e.ts && c.options.some((o) => o.media.path === last))?.options.map((o) => o.media.path) ?? [last];
}

/** What they were shown of a thing, newest first, without what lies in front of them now. */
export function versionsOf(thing: string, index: Index, but: string[] = []): Media[] {
  const seen = new Set(but);
  return index.talk(thing).filter((e) => e.kind === 'shown' && !!e.file).sort((a, b) => b.ts - a.ts).flatMap((e) => {
    if (seen.has(e.file!)) return [];
    seen.add(e.file!);
    return [{ ...mediaOf(e.file!, index, e.ts), shownAt: e.ts }];
  });
}

/** The files of a thing that wait for their word. */
export function waitingFiles(film: Pick<State, 'waiting' | 'choices' | 'asks'>, thing: string): string[] {
  return [
    ...film.waiting.filter((w) => w.thing === thing).flatMap((w) =>
      (w.type === 'choice' ? film.choices.find((c) => c.thing === thing)?.options.map((o) => o.media.path) ?? [] : w.file ? [w.file] : [])),
    ...film.asks.flatMap((a) => (a.about === thing && a.picture ? [a.picture.path] : [])),
  ];
}

/** The card a file waits on: its own, or that of the choice it is an option of. */
export const cardWith = (file: string, cards: Card[]): Card | undefined =>
  cards.find((c) => ('file' in c && c.file === file) || (c.type === 'choice' && c.options.some((o) => o.media.path === file)));

/** `called`: the name the page knows it by, before any name found here. */
export function factsOf(file: string, film: State, index: Index, called?: string): FileFacts {
  const brought = film.references.find((r) => r.picture === file);
  if (brought) {
    return { media: mediaOf(file, index, brought.mtime), name: called ?? (brought.line && brought.line.length <= LONG ? brought.line : 'What you brought'),
      thing: brought.thing, said: film.entries.filter((e) => e.kind === 'patron' && e.note?.file === file), versions: [] };
  }
  const talk = index.talk('film');
  const shown = showingOf(file, index);
  const linked = shown?.links[0] ?? talk.find((e) => e.file === file)?.links[0];
  const thing = index.shotWithFile(file)?.id ?? linked ?? index.scenes.find((c) => c.shelf.some((m) => m.path === file))?.id ?? 'film';
  const said = talk.filter((e) => e.kind === 'patron' && saidSomething(e) && spokenOf(e, index, film.choices).includes(file)).sort((a, b) => b.ts - a.ts);
  const media = mediaOf(file, index, shown?.ts);
  const grade = media.grade ?? said.find((e) => e.grade && e.file === file)?.grade;
  return { media: { ...media, ...(grade ? { grade } : {}) }, name: called ?? nameOfFile(file, index), thing, shown, said,
    versions: thing === 'film' ? [] : versionsOf(thing, index, [file]) };
}
