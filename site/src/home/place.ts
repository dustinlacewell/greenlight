/** Where they stood in the feed when they went on to another page: coming back, it stands there again. */
export interface Place { from?: string; days: number; many: Record<string, number>; top: number; /** the post that was being read, and how far its head stood from the top of the page */ post?: { id: string; off: number } }

/** The first post that is still to be seen. */
export function postAt(room: HTMLElement): Place['post'] {
  const edge = room.getBoundingClientRect().top;
  const post = [...room.querySelectorAll<HTMLElement>('[data-post]')].find((p) => p.getBoundingClientRect().bottom > edge);
  return post && { id: post.dataset.post!, off: post.getBoundingClientRect().top - edge };
}

/** Pictures above it may have another height by now, so the post counts and not the number of pixels. */
export function stand(room: HTMLElement, { top, post }: Place): void {
  room.scrollTop = top;
  const now = post && [...room.querySelectorAll<HTMLElement>('[data-post]')].find((p) => p.dataset.post === post.id);
  if (now) room.scrollTop += now.getBoundingClientRect().top - room.getBoundingClientRect().top - post!.off;
}

const left = new Map<string | undefined, Place>();
/** `of`: whose feed it is; each has its own place. */
export const leave = (of: string | undefined, place: Place): void => { left.set(of, place); };
/** Only for the feed that begins at the same day. */
export const comeBack = (of: string | undefined, from?: string): Place => {
  const place = left.get(of);
  return place && place.from === from ? place : { from, days: 1, many: {}, top: 0 };
};
