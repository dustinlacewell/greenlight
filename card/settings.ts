/** `queue.*` of greenlight.json, each with its default. */
import type { Production } from '../core/production.ts';

export interface Queue {
  /** programs that may be loaded at once */ seats: number;
  /** per cent of the card that is the screen's while somebody is there */ share: number;
  /** makers who take ordinary turns, or `all` */ ordinary: string[];
  /** where frozen copies lie */ frozen: string;
  /** folders with code that others change; none named: all */ living: string[];
  may_read_living: string[];
  /** endings that count as code, too */ code: string[];
}
const DEFAULTS: Queue = { seats: 4, share: 25, ordinary: [], frozen: '', living: [], may_read_living: [], code: [] };

export const queueOf = ({ settings }: Pick<Production, 'settings'>): Queue => ({ ...DEFAULTS, ...(settings as { queue?: Partial<Queue> }).queue });
