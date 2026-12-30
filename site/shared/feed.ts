/** What stands in the feed of a piece, as the page shows it (core/formats/feed.ts). Pure. */
import { events, type Event } from '../../core/formats/feed.ts';

/** `links`: the things of the film it belongs to. */
export interface FeedEvent extends Omit<Event, 'when'> { ts: number; links: string[] }

/** What the patron writes under a post. `pictures`: the ids of those that go with it. */
export interface CommentRequest { of: string; to?: string; at?: number; words: string; pictures?: string[] }

export const parseFeed = (page: string, links: string[]): FeedEvent[] => events(page).map(({ when, ...e }) => ({ ...e, ts: Date.parse(when), links }));
