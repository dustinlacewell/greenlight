/** What waits for their word, as the cards of the phone's deck: one thing each, in the order they come. Pure. */
import type { Choice, Media, State, Waiting } from '../../shared/types.ts';
import { askKey, waitKey } from '../../shared/waits.ts';
import type { Index } from '../film-index.ts';
import { kindOfPath } from '../shot/kind.ts';
import { base } from '../ui/format.ts';
import { titleOf } from '../ui/title.ts';
import { choiceTitle, optionName } from './naming.ts';

interface Common { key: string; thing: string; title: string }
export type Card = Common & (
  | { type: 'film' | 'picture' | 'sound'; media: Media; place: string; file: string; scene?: string; verdictTitle: string; note: string }
  | { type: 'choice'; place: string; options: { n: number; name: string; note: string; media: Media }[] }
  | { type: 'idea'; scene?: string; text: string; media?: Media }
  | { type: 'question'; id: string; answers: { text: string; more?: string }[]; ours: 1 | 2; scene?: string; media?: Media });

/** "The opening" inside a line: "for the opening". */
export const inLine = (name: string) => name.replace(/^The /, 'the ');

const mediaOf = (path: string, ts: number, index: Index): Media =>
  index.versionedWithFile(path)?.media.find((m) => m.path === path)
  ?? index.scenes.flatMap((c) => c.shelf).find((m) => m.path === path)
  ?? { path, kind: kindOfPath(path), mtime: ts, size: 0 };

/** The card of a choice, whether it waits or was answered. */
export function choiceOf({ thing, ts, options }: Choice, index: Index): Card | undefined {
  const scene = index.sceneOf(thing);
  const title = scene ? choiceTitle(thing, scene) : index.element(thing)?.name;
  return title && options.length ? { key: waitKey({ type: 'choice', thing, ts }), type: 'choice', thing, title, place: scene?.domain ?? 'whole',
    options: options.map(({ n, note, media }) => ({ n, note, name: optionName(note), media })) } : undefined;
}

function shownCard(w: Waiting, index: Index): Card {
  const file = w.file!;
  const media = mediaOf(file, w.ts, index);
  const made = index.versionedWithFile(file);
  const thing = made?.id ?? w.thing ?? 'film';
  const scene = made ? index.sceneOf(made.id) : index.scene(thing) ?? index.sceneOf(thing);
  return {
    key: waitKey(w), type: media.kind === 'video' ? 'film' : media.kind === 'audio' ? 'sound' : 'picture',
    thing, title: thing === 'film' ? titleOf(file, index) : index.nameOf(thing), media, file, scene: scene?.name,
    place: scene?.domain ?? 'whole', verdictTitle: made ? `${made.name}: ${base(file)}` : base(file), note: w.detail,
  };
}

function ideaCard(w: Waiting, index: Index): Card {
  const scene = index.sceneOf(w.thing!);
  return { key: waitKey(w), type: 'idea', thing: w.thing!, title: w.title, text: w.detail, scene: scene?.name,
    media: index.shot(w.thing!)?.best ?? scene?.best };
}

/**
 * The newest first; what was shown of one thing stands together, the oldest of it first, so that two films or pictures
 * of one shot are judged in the order they came. Pure.
 */
export function inShowingOrder(rows: Waiting[]): Waiting[] {
  const of = (w: Waiting) => (w.thing && w.thing !== 'film' ? w.thing : w.file!);
  const newest = new Map<string, number>();
  for (const w of rows) newest.set(of(w), Math.max(w.ts, newest.get(of(w)) ?? 0));
  return [...rows].sort((a, b) => newest.get(of(b))! - newest.get(of(a))! || of(a).localeCompare(of(b)) || a.ts - b.ts);
}

/** Choices first, then our questions, then what was shown (inShowingOrder); ideas that wait for a light come last. */
export function cardsOf(film: State, index: Index): Card[] {
  const rows = (type: Waiting['type']) => film.waiting.filter((w) => w.type === type);
  return [
    ...rows('choice').sort((a, b) => b.ts - a.ts).flatMap((w) => { const choice = film.choices.find((c) => c.thing === w.thing); return (choice && choiceOf(choice, index)) ?? []; }),
    ...film.asks.map((a): Card => ({ key: askKey(a), type: 'question', thing: a.about, title: a.question, id: a.id,
      answers: a.answers, ours: a.ours, scene: a.about === 'film' ? undefined : index.nameOf(a.about), media: a.picture })),
    ...inShowingOrder(rows('showing')).map((w) => shownCard(w, index)),
    ...rows('concept').map((w) => ideaCard(w, index)),
  ];
}

