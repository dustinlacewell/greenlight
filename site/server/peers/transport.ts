/** The way to another computer, whatever library goes it: links known by the public key of the other end, and on each of them streams (iroh.ts; a test has its own). */
import { Refused } from '../../../core/refused.ts';

export interface Stream {
  /** some bytes, at most so many; none: it is over */
  read(most: number): Promise<Uint8Array>;
  write(data: Uint8Array): Promise<void>;
  /** nothing more will be written */
  finish(): Promise<void>;
  /** breaks it off, both ways */
  stop(): void;
}
export interface Link {
  /** the public key of the other end, proven, in hexadecimal */
  key: string;
  open(): Promise<Stream>;
  /** the next stream the other end opens; nothing: the link is over */
  accept(): Promise<Stream | undefined>;
  close(): void;
  closed: Promise<unknown>;
}
export interface Transport {
  /** our own public key */
  key: string;
  connect(key: string): Promise<Link>;
  /** links that others open */
  listen(come: (link: Link) => void): void;
  close(): void;
}
export type Begin = (secret: Uint8Array) => Promise<Transport>;

/** The library is not installed. */
export class Missing extends Refused {
  constructor() { super('This Greenlight was installed without the part that reaches other computers. Run pnpm install in its folder site, then start it again.'); }
}
/** Nobody answered in time, or the way broke. */
export class Away extends Refused {}
/** The other one said no. It never says why. */
export class SaidNo extends Refused {}
