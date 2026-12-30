/** A thread of its own: reads the film anew when files change, and hands it over ready to be sent. It is asked by live.ts. */
import { inThread } from '../production.ts';
import { DIR } from '../../shared/folders.ts';
import { createHash } from 'node:crypto';
import { watch } from 'node:fs';
import { join } from 'node:path';
import { workerData } from 'node:worker_threads';
import { split } from '../../shared/split.ts';
import type { State } from '../../shared/types.ts';
import { missing, wanted, type Ahead } from '../media/ahead.ts';
import { hashes } from '../media/hash.ts';
import { lengths } from '../media/lengths.ts';
import { assemble } from '../model/assemble.ts';
import { readBell } from '../read/bell.ts';
import { dailiesBeside } from '../read/beside.ts';
import { looked } from '../read/looked.ts';
import { beginBell } from '../write/bell.ts';
import { helping, say } from './helping.ts';

/** JSON ready to be sent. */
export interface Part { body: Uint8Array<ArrayBuffer>; version: string }
export interface Film { first: Part; words: Part }
export type News = { film: Film } | { ahead: Ahead[] };

// Only where people write. The output is left to the sweep: makers write thousands of pictures an hour there,
// and Node on Windows ended without a word (0xC0000409) while it watched them.
const watched = () => [DIR.vision, DIR.verdicts, DIR.departments, DIR.areas, DIR.record, DIR.intake, DIR.efforts, ...dailiesBeside(), '.git/logs'];
const SWEEP = 60_000;

const root = inThread(workerData);
const lengthOf = lengths(root, soon);
const hashOf = hashes(root, soon);
const notMade = missing(root);
let had = '';
let hadAhead = '';
let due: ReturnType<typeof setTimeout> | undefined;
let first = 0;

/** The JSON of a part, with its version written into it: the page knows what it holds, whatever headers a proxy drops. */
function part(value: object): Part {
  const json = JSON.stringify(value);
  const version = createHash('sha1').update(json).digest('hex').slice(0, 16);
  return { body: new TextEncoder().encode(`{"v":"${version}",${json.slice(1)}`), version };
}

async function build(): Promise<State | undefined> {
  clearTimeout(due);
  due = undefined;
  first = 0;
  try {
    const whole = assemble(root, new Date(), lengthOf, hashOf);
    if (!readBell(root)) whole.bell = await beginBell(root, whole);
    const parts = split(whole);
    const film: Film = { first: part(parts.first), words: part(parts.words) };
    const version = `${film.first.version} ${film.words.version}`;
    if (version !== had) say({ film } satisfies News, [film.first.body.buffer, film.words.body.buffer]);
    had = version;
    return whole;
  } catch (e) {
    console.error('could not read the film:', (e as Error).message);
  }
}
/** Wait until the writing stops, but never more than five seconds: renderers write all the time. */
function soon(): void {
  first ||= Date.now();
  clearTimeout(due);
  due = setTimeout(build, Date.now() - first > 4000 ? 0 : 900);
}

/** A change that no watcher told of is caught here, and new pictures are found whose small ones can be made beforehand. */
async function sweep(): Promise<void> {
  const film = await build();
  if (!film) return;
  const ahead = notMade(wanted(film, (await looked(root)).files, Date.now()));
  const names = ahead.map((a) => a.out).join();
  if (names !== hadAhead) say({ ahead } satisfies News);
  hadAhead = names;
}

function start(): void {
  for (const rel of watched()) {
    try {
      watch(join(root, rel), { recursive: true }, (_, name) => {
        if (!name || !/__pycache__|\.(half|lock|writing)/.test(String(name))) soon();
      }).on('error', () => {});
    } catch { /* a folder that is not there is not watched */ }
  }
  const again = () => void sweep().catch((e) => console.error('could not look for new pictures:', e)).finally(() => setTimeout(again, SWEEP));
  again();
}

helping(async () => { await build(); }, start);
