/** When a piece of talk is long, and how it starts. Pure. */
export const isLong = (text: string): boolean => text.length > 640 || text.split('\n').length > 8;

/** The first sentence and what follows, without the page's marks. */
export function lead(text: string): [string, string] {
  const bare = text.replace(/\*\*|`|^#+ /gm, '').replace(/\n{2,}/g, '\n').trim();
  const cut = /[.!?](?=\s)|\n/.exec(bare);
  const at = cut ? cut.index + 1 : bare.length;
  const end = Math.min(at, 200);
  return [bare.slice(0, end).trim(), bare.slice(end, 1200).trim()];
}
