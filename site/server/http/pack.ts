/** Text made small for the line: brotli where the browser takes it, else gzip. The work is done beside the server's own thread. */
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

export type Body = string | Uint8Array;
export interface Packed { data: Uint8Array; encoding?: 'br' | 'gzip' }

const held = new Map<string, Promise<Packed>>();
const gzipped = promisify(gzip);
const brotli = promisify(brotliCompress);

const make = async (encoding: 'br' | 'gzip', body: Body, best: boolean): Promise<Packed> => ({
  data: encoding === 'br' ? await brotli(body, { params: { [constants.BROTLI_PARAM_QUALITY]: best ? 11 : 9 } }) : await gzipped(body), encoding,
});

/** `best`: as small as can be, for what is packed once and stays, such as the page's own code. It takes about a second. */
export async function pack(accepts: string, body: Body, key?: string, best = false): Promise<Packed> {
  const encoding = body.length <= 2000 ? undefined : /\bbr\b/.test(accepts) ? 'br' : /\bgzip\b/.test(accepts) ? 'gzip' : undefined;
  if (!encoding) return { data: typeof body === 'string' ? Buffer.from(body) : body };
  const name = key && `${encoding}|${key}`;
  const have = name ? held.get(name) : undefined;
  if (have) return have;
  const made = make(encoding, body, best);
  if (name) {
    // Old versions of the film and old builds are not kept for ever.
    if (held.size >= 24) held.clear();
    held.set(name, made);
  }
  return made;
}
