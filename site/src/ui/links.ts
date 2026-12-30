/** The web addresses in a text, cut out of it. Pure: a text goes in, its pieces come out in order. */
export interface Piece { text: string; /** where it leads */ to?: string }

/** `[words](address)`, or an address that stands by itself. */
const LINK = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(?:https?:\/\/|www\.)[^\s<>"`]+/g;

/** A sentence's own mark at the end of an address, and a bracket that was opened before it, are not part of it. */
function bare(found: string): string {
  let url = found;
  for (;;) {
    const last = url.at(-1)!;
    const alone = last === ')' && url.split(')').length > url.split('(').length;
    if (!alone && !/[.,;:!?'*\]}]/.test(last)) return url;
    url = url.slice(0, -1);
  }
}
const full = (url: string) => (url.startsWith('www.') ? `https://${url}` : url);

export function piecesOf(text: string): Piece[] {
  const out: Piece[] = [];
  let from = 0;
  for (const m of text.matchAll(LINK)) {
    const shown = m[1] ?? bare(m[0]);
    const end = m.index + (m[1] ? m[0].length : shown.length);
    if (!m[1] && !/^(https?:\/\/|www\.)[^\s/]/.test(shown)) continue;
    if (m.index > from) out.push({ text: text.slice(from, m.index) });
    out.push({ text: shown, to: m[2] ?? full(shown) });
    from = end;
  }
  if (from < text.length) out.push({ text: text.slice(from) });
  return out;
}
