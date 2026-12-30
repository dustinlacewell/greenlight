/** What Judge says and shows of the thing in front: its picture or its words, its name with the way to its page, and what the crew wrote. Pure. */
import type { Media } from '../../../shared/types.ts';
import type { Card } from '../../deck/cards.ts';
import type { Index } from '../../film-index.ts';
import type { Lying } from '../../room/lying.ts';
import { plain } from '../../ui/words.ts';
import type { Subject } from './subject.ts';

export interface Shown {
  /** the shot, the element, the scene or 'film' */
  thing: string;
  name: string;
  /** the page of the thing */
  to?: string;
  scene?: { name: string; to: string };
  /** what lies on the screen */
  screen?: Lying & { media: Media };
  /** where nothing can be seen: the words themselves, large */
  words?: string;
  /** what the crew wrote with it */
  note?: string;
}
type Place = Pick<Shown, 'thing' | 'name' | 'to' | 'scene'>;

/** `own`: what it is called where no page has it. */
function placeOf(thing: string, own: string, index: Index, file?: string): Place {
  const made = index.versioned(thing);
  const scene = index.sceneOf(thing) ?? index.scene(thing);
  if (!made) return scene ? { thing, name: scene.name, to: index.href(scene.id) } : { thing, name: own };
  const at = file && made.media.some((m) => m.path === file) ? `?v=${encodeURIComponent(file)}` : '';
  return { thing, name: made.name, to: `${index.href(thing)}${at}`, scene: scene && { name: scene.name, to: index.href(scene.id) } };
}
const screenOf = (media: Media, title: string) => ({ media, name: title, title });

/** One film, picture or sound. */
export const shownOf = ({ media, file, thing, name, note }: Subject, index: Index): Shown =>
  ({ ...placeOf(thing, name, index, file), screen: screenOf(media, name), note: plain(note) || undefined });

type Option = Extract<Card, { type: 'choice' }>['options'][number];
export const optionTitle = ({ n, name }: Pick<Option, 'n' | 'name'>): string => (name ? `Option ${n}: ${name}` : `Option ${n}`);

/** `option`: the one in front. */
export function shownOfCard(card: Extract<Card, { type: 'choice' | 'idea' | 'question' }>, index: Index, option?: Option): Shown {
  const { media } = card.type === 'choice' ? option! : card;
  const place = placeOf(card.thing, card.type === 'question' ? 'The whole film' : card.title, index, media?.path);
  if (card.type === 'choice') return { ...place, screen: screenOf(option!.media, optionTitle(option!)), note: `Option ${option!.n}${option!.note ? `: ${plain(option!.note)}` : ''}` };
  const words = card.type === 'idea' ? card.text || card.title : card.title;
  if (!media) return { ...place, words };
  return { ...place, screen: screenOf(media, card.type === 'idea' ? card.title : place.name), note: card.type === 'idea' ? card.text || undefined : undefined };
}
