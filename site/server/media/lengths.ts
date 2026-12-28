/**
 * How long a film is, read from its own header: a few small reads and no other program. It is read beside the work
 * (learning.ts), because a cold disk took 14 seconds for 88 films.
 */
import { open } from 'node:fs/promises';
import { learning, type FileFacts } from './learning.ts';

export type { FileFacts };
/** Seconds of this film; undefined until it is read, and for a file that is no film or is still being written. */
export type LengthOf = (file: FileFacts) => number | undefined;
/** `bytes` bytes from `from` on; fewer where the file ends. */
export type Read = (from: number, bytes: number) => Promise<Buffer>;

/** The place of the box `name` between two places of an mp4: its content's start and its end. */
async function box(read: Read, name: string, from: number, to: number): Promise<[number, number] | undefined> {
  for (let at = from; at + 8 <= to;) {
    const head = await read(at, 16);
    if (head.length < 8) return;
    const small = head.readUInt32BE(0);
    const wide = small === 1 && head.length === 16;
    const size = wide ? Number(head.readBigUInt64BE(8)) : small === 0 ? to - at : small;
    const start = at + (wide ? 16 : 8);
    if (size < start - at) return;
    if (head.toString('latin1', 4, 8) === name) return at + size <= to ? [start, at + size] : undefined;
    at += size;
  }
}

/** The length an mp4 states in its movie header. Pure, but for `read`. */
export async function mp4Seconds(read: Read, size: number): Promise<number | undefined> {
  const movie = await box(read, 'moov', 0, size);
  const header = movie && await box(read, 'mvhd', ...movie);
  if (!header) return;
  const b = await read(header[0], 32);
  const long = b[0] === 1;
  if (b.length < (long ? 32 : 20)) return;
  const perSecond = b.readUInt32BE(long ? 20 : 12);
  const seconds = (long ? Number(b.readBigUInt64BE(24)) : b.readUInt32BE(16)) / perSecond;
  return seconds > 0 && Number.isFinite(seconds) ? seconds : undefined;
}

async function fromDisk(full: string, size: number): Promise<number | undefined> {
  const file = await open(full, 'r');
  try {
    return await mp4Seconds(async (from, bytes) => {
      const { buffer, bytesRead } = await file.read(Buffer.alloc(bytes), 0, bytes, from);
      return buffer.subarray(0, bytesRead);
    }, size);
  } finally { await file.close(); }
}

export const lengths = (root: string, learnt: () => void, measure = fromDisk): LengthOf => learning(root, learnt, measure);
