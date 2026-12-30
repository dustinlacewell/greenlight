/** `queue.*` of greenlight.json, each with its default. */
import type { Production } from '../core/production.ts';

export interface Queue {
  /** programs that may be loaded at once */ seats: number;
  /** per cent of the card that is the screen's while somebody is there */ share: number;
  /** what programs outside the line take: a path */ old_lock: string;
  /** makers who take ordinary turns, or `all` */ ordinary: string[];
  /** GB of the card's memory */ memory: { soft: number; hard: number };
  /** where frozen copies lie */ frozen: string;
  /** folders with code that others change; none named: all */ living: string[];
  may_read_living: string[];
  /** endings that count as code, too */ code: string[];
}
const DEFAULTS: Queue = { seats: 4, share: 25, old_lock: '', ordinary: [], memory: { soft: 10, hard: 14 }, frozen: '', living: [], may_read_living: [], code: [] };

export function queueOf({ settings }: Pick<Production, 'settings'>): Queue {
  const { queue = {} } = settings as { queue?: Partial<Queue> };
  return { ...DEFAULTS, ...queue, memory: { ...DEFAULTS.memory, ...queue.memory } };
}
