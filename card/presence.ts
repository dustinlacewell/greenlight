/** Which part of the card is the screen's at this moment: `queue.share`, while somebody is there. Senses are only asked while a renderer asks. */
import { NOTHING_HEARD, somebody, type Senses } from '../core/rules/resting.ts';
import { Helper } from './helper.ts';

const EVERY = 1;

export class Presence {
  readonly #helper?: Pick<Helper, 'ask' | 'end'>;
  #heard = NOTHING_HEARD;
  #there = true;
  #asked = -Infinity;
  #waits = false;

  constructor(helper: Pick<Helper, 'ask' | 'end'> | undefined = process.platform === 'win32' ? new Helper() : undefined) { this.#helper = helper; }

  /** Per cent. The answer is that of the last look, so nobody waits for one. Until we know better, somebody is there. */
  free(share: number, now: number): number {
    if (share > 0 && !this.#waits && now - this.#asked >= EVERY) void this.#look(now);
    return share > 0 && this.#there ? share : 0;
  }
  end(): void { this.#helper?.end(); }

  async #look(now: number): Promise<void> {
    [this.#waits, this.#there] = [true, now - this.#asked < 3 * EVERY ? this.#there : true]; // an old answer does not count
    const said = this.#helper ? await this.#helper.ask('senses') : null;
    [this.#waits, this.#asked] = [false, Date.now() / 1000];
    const { there, heard } = somebody(this.#heard, sensed(said), this.#asked);
    [this.#there, this.#heard] = [there, heard];
  }
}

function sensed(said: unknown): Senses | undefined {
  if (!said || typeof said !== 'object') return undefined;
  const number = (name: string): number => { const x = (said as Record<string, unknown>)[name]; return typeof x === 'number' ? x : NaN; };
  return { untouched: number('untouched'), loudness: number('loudness'), heat: number('heat') };
}
