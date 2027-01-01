/**
 * How two peers talk: a stream for each question. It is one line of JSON; the answer is one line of JSON, `{"size": N}` or
 * `{"no": "no"}`, and then N bytes. Nothing is read before its length is known to be allowed, and all of it has its time.
 */
import { Refused } from '../../../core/refused.ts';
import { isGroup } from '../../../core/formats/json.ts';
import { Away, SaidNo, type Link, type Stream } from './transport.ts';

/** bytes of a line */
const MOST_LINE = 2000;
/** in ms: until a question has come; until an answer begins, for the other one may have to read its whole house first; for each piece of it */
export const TIMES = { question: 10_000, begins: 120_000, piece: 30_000 };
/** bytes in a ms: an answer that is slower than this all along is given up */
const SLOWEST = 50;
const PIECE = 256 * 1024;

/** `stop` lets go of what still waits. */
export async function within<T>(ms: number, job: Promise<T>, stop: () => void, words = 'no answer came in time'): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, fail) => { timer = setTimeout(() => { fail(new Away(words)); stop(); }, ms); });
  try { return await Promise.race([job, late]); } finally { clearTimeout(timer); }
}

/** A line, and then bytes, out of a stream that comes in pieces. */
function reading(stream: Stream) {
  let rest: Uint8Array = new Uint8Array();
  return {
    async line(): Promise<Record<string, unknown>> {
      let text = Buffer.alloc(0);
      for (;;) {
        const end = text.indexOf(10);
        if (end >= 0) { rest = text.subarray(end + 1); text = text.subarray(0, end); break; }
        if (text.length > MOST_LINE) throw new Refused('a line was too long');
        const piece = await stream.read(MOST_LINE);
        if (!piece.length) throw new Away('the answer broke off');
        text = Buffer.concat([text, piece]);
      }
      let said: unknown;
      try { said = JSON.parse(text.toString('utf8')); } catch { /* refused below, without its words */ }
      if (!isGroup(said)) throw new Refused('what came is no line of this talk');
      return said;
    },
    async bytes(size: number): Promise<Uint8Array> {
      if (rest.length > size) throw new Refused('more came than was said');
      const all = new Uint8Array(size);
      all.set(rest);
      for (let have = rest.length; have < size;) {
        const piece = await within(TIMES.piece, stream.read(Math.min(PIECE, size - have)), stream.stop);
        if (!piece.length) throw new Away('the answer broke off');
        if (piece.length > size - have) throw new Refused('more came than was said');
        all.set(piece, have);
        have += piece.length;
      }
      return all;
    },
  };
}

const lineFor = (said: object): Uint8Array => Buffer.from(`${JSON.stringify(said)}\n`);
const NO = lineFor({ no: 'no' });

/** `most`: bytes the answer may have. */
export async function ask(link: Link, question: object, most: number): Promise<Uint8Array> {
  const stream = await within(TIMES.piece, link.open(), link.close);
  const { line, bytes } = reading(stream);
  try {
    await within(TIMES.piece, stream.write(lineFor(question)).then(() => stream.finish()), stream.stop);
    const { size, no } = await within(TIMES.begins, line(), stream.stop);
    if (no !== undefined) throw new SaidNo('the other one said no');
    if (typeof size !== 'number' || !Number.isInteger(size) || size < 0) throw new Refused('the answer does not say how long it is');
    if (size > most) throw new Refused(`the answer is longer than it may be: ${size} bytes`);
    return await within(TIMES.piece + size / SLOWEST, bytes(size), stream.stop);
  } catch (e) {
    // What the library says of a broken way helps nobody.
    throw e instanceof Refused ? e : new Away('the way to it broke');
  } finally { stream.stop(); } // also after a whole answer: whatever follows it is not wanted
}

/** Reads one question and answers it. `answer` gives nothing for a no: whoever asks never hears why. */
export async function answerOne(stream: Stream, answer: (question: Record<string, unknown>) => Promise<Uint8Array | undefined>): Promise<void> {
  try {
    const question = await within(TIMES.question, reading(stream).line(), stream.stop);
    const said = await answer(question).catch(() => undefined);
    const write = async (): Promise<void> => {
      await stream.write(said ? lineFor({ size: said.length }) : NO);
      if (said?.length) await stream.write(said);
      await stream.finish();
    };
    await within(TIMES.piece + (said?.length ?? 0) / SLOWEST, write(), stream.stop);
  } catch { stream.stop(); }
}
