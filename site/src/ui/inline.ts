/** The words of a line: heavy, slanted, code, links, pictures, and the paths the server found a page for. Pure. */
export type Inline =
  | { t: 'plain'; text: string }
  | { t: 'code'; text: string }
  | { t: 'heavy'; words: Inline[] }
  | { t: 'slanted'; words: Inline[] }
  | { t: 'struck'; words: Inline[] }
  | { t: 'link'; to: string; words: Inline[]; /** the address stood there by itself */ bare?: true }
  | { t: 'picture'; to: string; name: string }
  /** a path that names a thing of ours, to be said by its title */
  | { t: 'named'; to: string };

const FORMS: { form: RegExp; make: (m: RegExpExecArray, known: ReadonlySet<string>) => Inline | undefined }[] = [
  { form: /`([^`]+)`/, make: (m, known) => (known.has(m[1]) ? { t: 'named', to: m[1] } : { t: 'code', text: m[1] }) },
  { form: /!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?[^)]*\)/, make: (m) => ({ t: 'picture', name: m[1], to: m[2] }) },
  { form: /\[([^\]]+)\]\(\s*<?([^)\s>]+)>?[^)]*\)/, make: (m, known) => ({ t: 'link', to: m[2], words: inlineOf(m[1], known) }) },
  { form: /https?:\/\/(?:\([^\s()]*\)|[^\s<>|()\]])*(?:\([^\s()]*\)|[^\s<>|()\].,;:!?'"*`])/, make: (m) => ({ t: 'link', to: m[0], words: [{ t: 'plain', text: site(m[0]) }], bare: true }) },
  { form: /\*\*(?=\S)(.+?\S|\S)\*\*(?!\*)/, make: (m, known) => ({ t: 'heavy', words: inlineOf(m[1], known) }) },
  { form: /(?<![\w*])\*(?=[^\s*])(.+?)(?<=[^\s*])\*(?![\w*])/, make: (m, known) => ({ t: 'slanted', words: inlineOf(m[1], known) }) },
  { form: /(?<![\w_])_(?=[^\s_])(.+?)(?<=[^\s_])_(?![\w_])/, make: (m, known) => ({ t: 'slanted', words: inlineOf(m[1], known) }) },
  { form: /~~(.+?)~~/, make: (m, known) => ({ t: 'struck', words: inlineOf(m[1], known) }) },
  { form: /(?<=\()(?:[\w-]+\/)+[\w-]+(?:\.md)?(?=\))/, make: (m, known) => (known.has(m[0]) ? { t: 'named', to: m[0] } : undefined) },
];

/** A bare address reads as the site it leads to. */
export const site = (url: string): string => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

export function inlineOf(text: string, known: ReadonlySet<string>): Inline[] {
  const out: Inline[] = [];
  const plain = (s: string) => { if (s) out.push({ t: 'plain', text: s.replace(/\\([\\`*_{}[\]()#+.!|<>-])/g, '$1') }); };
  let rest = text;
  while (rest) {
    let first: { at: number; long: number; made: Inline } | undefined;
    for (const { form, make } of FORMS) {
      const m = form.exec(rest);
      if (!m || (first && m.index >= first.at)) continue;
      const made = make(m, known);
      if (made) first = { at: m.index, long: m[0].length, made };
    }
    if (!first) break;
    plain(rest.slice(0, first.at));
    out.push(first.made);
    rest = rest.slice(first.at + first.long);
  }
  plain(rest);
  return out;
}
export const wordsIn = (inline: Inline[]): string =>
  inline.map((i) => ('words' in i ? wordsIn(i.words) : 'text' in i ? i.text : i.t === 'picture' ? i.name : '')).join('');
