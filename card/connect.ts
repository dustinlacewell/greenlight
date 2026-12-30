/** Our side of the talk with the broker: starts one if there is none, and says the same again after the connection was lost. */
import { connect, type Socket } from 'node:net';
import type { Program } from '../core/rules/turns.ts';
import { Refused } from '../core/refused.ts';
import { startBroker } from './apart.ts';
import { asLine, eachLine } from './lines.ts';
import type { Place } from './place.ts';

export type Answer = Record<string, any>;
const AGAIN = 50, START_AGAIN = 5000;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

export class Line {
  readonly place: Place;
  /** Milliseconds we look for a broker; then something is wrong here. */
  readonly patience: number;
  /** Who we are, as the broker sees it. */
  me: Program = { process: process.pid };
  #socket?: Socket;
  #isClosed = false;
  #hear: (answer: Answer | null) => void = () => {};

  constructor(place: Place, patience = 60_000) { [this.place, this.patience] = [place, patience]; }

  /** Says it, and hears answers until `take` makes something of one, or we are closed: then never. If the connection is lost, `word` is asked again for what to say. */
  async say<T>(word: () => object, take: (answer: Answer) => T | undefined): Promise<T> {
    for (;;) {
      const socket = this.#socket ?? await this.#open();
      const found = await new Promise<{ value: T } | null>((done) => {
        this.#hear = (answer) => {
          if (!answer) return done(null);
          if (answer['refused']) throw new Error(answer['refused']);
          const value = take(answer);
          if (value !== undefined) done({ value });
        };
        socket.write(asLine(word()));
      });
      this.#hear = () => {};
      if (found) return found.value;
      if (this.#isClosed) return new Promise(() => {});
    }
  }
  close(): void { this.#isClosed = true; this.#socket?.destroy(); this.#socket = undefined; }

  async #open(): Promise<Socket> {
    const end = Date.now() + this.patience;
    for (let startedAt = 0; ; await pause(AGAIN)) {
      const socket = await reached(this.place.address);
      if (socket) {
        this.#socket = socket;
        const lost = () => { if (this.#socket === socket) this.#socket = undefined; this.#hear(null); };
        socket.on('close', lost);
        eachLine(socket, (line) => this.#hear(JSON.parse(line) as Answer));
        const me = await new Promise<Program | null>((done) => {
          this.#hear = (answer) => done(answer && answer['hello']);
          socket.write(asLine({ hello: process.pid }));
        });
        if (me) { this.me = me; return socket; }
        continue;
      }
      if (Date.now() > end) throw new Refused(`The broker of this line does not answer. What went wrong stands in ${this.place.folder}, broker.txt.`);
      if (Date.now() - startedAt > START_AGAIN) { startedAt = Date.now(); await startBroker(this.place); }
    }
  }
}

function reached(address: string): Promise<Socket | undefined> {
  return new Promise((done) => {
    const socket = connect(address);
    socket.once('connect', () => { socket.removeAllListeners('error').on('error', () => socket.destroy()); done(socket); });
    socket.once('error', () => { socket.destroy(); done(undefined); });
  });
}
