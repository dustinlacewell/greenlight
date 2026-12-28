/**
 * An answer is never lost. It is put into the phone's own storage at the tap; it is held there while Undo stands;
 * then it is sent until the server says it has it, also at the next opening of the page. No browser is needed here:
 * the storage and the sending are handed in.
 *
 * Words typed under an answer are never cut off by leaving: what stands goes, marked as still being written, and what
 * is typed after that follows into the same line.
 */
import type { Reply } from '../../shared/types.ts';

export interface Store { get: () => string | null; set: (value: string) => void }
/** True when the server says that it has the reply. */
export type Send = (reply: Reply) => Promise<boolean>;

/** what stands in the field under one answer; `went`: what has left the phone with it or after it */
interface Typing { of: string; title: string; words: string; went?: string; pictures?: string[] }

const same = (words: string, pictures: string[] = []) => (pictures.length ? `${words}\n${pictures.join(' ')}` : words);
const says = (words: string, pictures?: string[]) => !!words.trim() || !!pictures?.length;

export function outbox(store: Store, send: Send, changed: () => void = () => {}) {
  let typing: Typing | undefined;
  let more = 0;
  let held: Reply | undefined;
  let queue: Reply[] = [];
  let failed = false;
  let sending: Promise<void> | undefined;
  try {
    const kept = JSON.parse(store.get() ?? '{}') as { held?: Reply; queue?: Reply[]; typing?: Typing };
    held = kept.held;
    typing = kept.typing;
    queue = Array.isArray(kept.queue) ? kept.queue : [];
  } catch { /* a store that was cut off: there is nothing to read */ }

  const save = () => { store.set(JSON.stringify({ held, queue, typing })); changed(); };
  const letGo = () => {
    if (!held) return;
    if (typing?.of === held.id) typing = { ...typing, went: same(held.words, held.pictures) };
    queue = [...queue, held];
    held = undefined;
  };
  /** The words for an answer that has gone follow it. `writing`: the field is still open. */
  const follow = (writing: boolean) => {
    if (!typing || held?.id === typing.of || !says(typing.words, typing.pictures)) return;
    queue = [...queue, { id: `${typing.of.slice(0, 40)}-more-${Date.now().toString(36)}${more++}`, at: Date.now(), card: `finish:${typing.of}`,
      title: typing.title, words: typing.words, ...(typing.pictures?.length ? { pictures: typing.pictures } : {}), writing: writing || undefined, kind: 'finish', of: typing.of }];
    typing = { ...typing, went: same(typing.words, typing.pictures) };
  };
  /** Typed since the words left: they follow. */
  const rest = () => { if (typing && same(typing.words, typing.pictures) !== (typing.went ?? '')) follow(true); };
  async function one(reply: Reply): Promise<void> {
    const has = await send(reply).catch(() => false);
    if (has) queue = queue.filter((r) => r.id !== reply.id);
    failed = !has;
    save();
  }
  /** Each one once, one after the other. One that is refused does not hold up those behind it. */
  async function each(): Promise<void> {
    const tried = new Set<string>();
    for (let next: Reply | undefined = queue[0]; next; next = queue.find((r) => !tried.has(r.id))) {
      tried.add(next.id);
      await one(next);
    }
    // Cleared in the same step as the last look, so that one added now is not left for later.
    sending = undefined;
  }
  // With nothing to send nothing is started: `each` would end before it was noted as running.
  const flush = (): Promise<void> => (queue.length === 0 ? Promise.resolve() : (sending ??= each()));

  return {
    held: () => held,
    queue: () => queue,
    failed: () => failed,
    /** the cards that have an answer here which the server may not have yet */
    cards: () => new Set([...queue, ...(held ? [held] : [])].map((r) => r.card)),
    flush,
    /** A tap. The answer before it is sent now. */
    hold(reply: Reply) {
      rest();
      typing = undefined;
      letGo();
      held = reply;
      save();
      void flush();
    },
    /** What stands in the field under an answer, at every change. It is in the phone's storage at once. */
    say(id: string, title: string, words: string, pictures?: string[]) {
      typing = { of: id, title, words, pictures, went: typing?.of === id ? typing.went : undefined };
      if (held?.id === id) held = { ...held, words, pictures, writing: words.trim() ? true : undefined };
      save();
    },
    /** "Done": the words are whole. An answer that has gone gets them after it, in its own line. */
    done(id: string, title: string, words: string, pictures?: string[]) {
      if (held?.id === id) held = { ...held, words, pictures, writing: undefined };
      else {
        typing = { of: id, title, words, pictures, went: typing?.of === id ? typing.went : undefined };
        follow(false);
      }
      typing = undefined;
      save();
      void flush();
    },
    /** The field is left without "Done". */
    rest() {
      rest();
      save();
      void flush();
    },
    /** Undo's time is over. */
    release(id?: string) {
      // At the opening of the page: what was typed and never left the phone follows now.
      if (!id) rest();
      if (!held || (id && held.id !== id)) return save();
      letGo();
      save();
      void flush();
    },
    undo(): Reply | undefined {
      const was = held;
      held = undefined;
      if (typing?.of === was?.id) typing = undefined;
      save();
      return was;
    },
    put(reply: Reply) {
      queue = [...queue, reply];
      save();
      void flush();
    },
    /** The page is hidden or closed: everything goes at once. The server writes a reply once, however often it comes. */
    leave(): Promise<void> {
      rest();
      letGo();
      save();
      return Promise.all(queue.map(one)).then(() => {});
    },
  };
}
export type Outbox = ReturnType<typeof outbox>;
