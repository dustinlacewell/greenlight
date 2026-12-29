/** Words that are handed over one after another, as the one who reads asks for them. */
export function mailbox<T>(): { put(one: T): void; close(): void; all: AsyncIterable<T> } {
  const waiting: T[] = [];
  let wake: (() => void) | undefined;
  let closed = false;
  const stir = () => { wake?.(); wake = undefined; };
  return {
    put(one) { waiting.push(one); stir(); },
    close() { closed = true; stir(); },
    all: {
      async* [Symbol.asyncIterator]() {
        for (;;) {
          while (waiting.length) yield waiting.shift()!;
          if (closed) return;
          await new Promise<void>((done) => { wake = done; });
        }
      },
    },
  };
}
