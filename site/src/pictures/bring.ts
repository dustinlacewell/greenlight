/** Pictures go to the server before the words that name them, each once; and the browser lets go of them when the words are in. */
import { reach } from '../reach.ts';
import { forgetAnswers, listed } from './lists.ts';
import { allKept, dropPictures, getPicture, type Kept } from './store.ts';

const DAY = 24 * 3600_000;
/** those the server has, and since when: it keeps them for some days */
const there = new Map<string, number>();
const onWay = new Map<string, Promise<boolean>>();

const asData = (bytes: ArrayBuffer) => new Promise<string>((done, fail) => {
  const reader = new FileReader();
  reader.onload = () => done(String(reader.result));
  reader.onerror = () => fail(new Error('The picture could not be read.'));
  reader.readAsDataURL(new Blob([bytes]));
});

async function send({ id, bytes }: Kept): Promise<void> {
  const answer = await reach('picture', { id, data: await asData(bytes) }, 180_000);
  if (answer.ok) return void there.set(id, Date.now());
  throw new Error(((await answer.json().catch(() => ({}))) as { error?: string }).error ?? `the server said ${answer.status}`);
}
async function one(id: string): Promise<boolean> {
  if (Date.now() - (there.get(id) ?? 0) < DAY) return true;
  const kept = await getPicture(id);
  if (!kept) return false;
  await send(kept);
  return true;
}

/** Resolves with those that are at the server. One whose bytes this browser has lost is left out, so that the words still go. */
export async function bring(ids: string[] = []): Promise<string[]> {
  const came: string[] = [];
  for (const id of ids) {
    const way = onWay.get(id) ?? one(id).finally(() => onWay.delete(id));
    onWay.set(id, way);
    if (await way) came.push(id);
  }
  return came;
}

/** The words that name them are written. */
export const settle = (ids: string[] = []): void => { if (ids.length) void dropPictures(ids); };

/** At the opening of the page: bytes that no field and no waiting answer names any more. */
export async function sweepPictures(waiting: string): Promise<void> {
  forgetAnswers();
  const named = listed();
  const old = (await allKept()).filter((p) => Date.now() - p.at > DAY && !named.has(p.id) && !waiting.includes(p.id));
  await dropPictures(old.map((p) => p.id));
}
