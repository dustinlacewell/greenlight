/** One short line where the site cuts long words off (docs/arrangement/short-lines.md): what goes between the page and the server. Pure. */

export const MODELS = ['haiku', 'sonnet', 'opus', 'off'] as const;
export type ShortModel = (typeof MODELS)[number];

export type ShortKind = 'room' | 'notice' | 'command';
/** The longest line of each kind, in signs: no longer than what the cut words take, so that nothing moves. */
export const MOST_LINE: Record<ShortKind, number> = { room: 110, notice: 70, command: 60 };
/** Only words longer than the line that would stand for them are worth asking about. */
export const isLong = (kind: ShortKind, shown: string): boolean => shown.length > MOST_LINE[kind];
/** A talk of several messages is more than its first line, so it is asked about also where that line is shorter; but not where there is hardly room. */
const LEAST_ROOM = 60;
export const isLongTalk = (shown: string, messages: number): boolean => isLong('room', shown) || (messages > 1 && shown.length >= LEAST_ROOM);
/** The longest line for this place: never longer than the words it lies over. */
export const roomFor = (kind: ShortKind, shown: string): number => Math.min(MOST_LINE[kind], shown.length || MOST_LINE[kind]);

/** Who wrote a piece of it: the server leaves out what the owner wrote. */
export interface Part { who: string; text: string }
/** `ref`: of a room, the key of its row. `shown`: the words as they stand on the page now. */
export interface Ask { id: string; kind: ShortKind; ref?: string; shown?: string; parts?: Part[] }
export const MOST_ASKS = 60;

/** `wait`: more is on its way. */
export interface Lines { lines: Record<string, string>; wait: boolean; off?: boolean }

/** Why nothing new is written at the moment. */
export type Rest = 'pace' | 'day' | 'outside';
export interface Summaries { model: ShortModel; /** calls made today */ calls: number; most: number; rest?: Rest }
