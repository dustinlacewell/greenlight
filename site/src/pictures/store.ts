/** The bytes of pictures that are not with us yet, by id, in the browser's own storage. Where that is shut, in the page. */
export interface Kept { id: string; type: string; bytes: ArrayBuffer; at: number }

const spare = new Map<string, Kept>();
let base: Promise<IDBDatabase> | undefined;
const opened = () => (base ??= new Promise<IDBDatabase>((done, fail) => {
  const ask = indexedDB.open('greenlight', 1);
  ask.onupgradeneeded = () => ask.result.createObjectStore('pictures', { keyPath: 'id' });
  ask.onsuccess = () => done(ask.result);
  ask.onerror = () => fail(ask.error);
}));

async function ask<T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const deal = (await opened()).transaction('pictures', mode);
  const request = act(deal.objectStore('pictures'));
  return new Promise((done, fail) => {
    deal.oncomplete = () => done(request.result);
    deal.onerror = deal.onabort = () => fail(deal.error);
  });
}

export async function putPicture(one: Kept): Promise<void> {
  await ask('readwrite', (s) => s.put(one)).catch(() => { spare.set(one.id, one); });
}
export const getPicture = async (id: string): Promise<Kept | undefined> =>
  spare.get(id) ?? (await ask<Kept | undefined>('readonly', (s) => s.get(id)).catch(() => undefined));
export async function dropPictures(ids: string[]): Promise<void> {
  for (const id of ids) {
    spare.delete(id);
    await ask('readwrite', (s) => s.delete(id)).catch(() => {});
  }
}
export const allKept = (): Promise<Kept[]> => ask<Kept[]>('readonly', (s) => s.getAll()).catch(() => []);
