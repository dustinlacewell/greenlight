/**
 * Which words speak of one file. People write its whole name, or shorten it: "light2-20" for light2-20-forever,
 * "over-the-mud-7", "the boat (12)", "MOTION, 13". A doubtful one is missed rather than a wrong one shown. Pure.
 */
export interface Names {
  /** the file's own name, without the day and hour the chronicler puts before it */
  stem: string;
  /** who made it, as the name says: "motion", "light2" */
  maker?: string;
  /** the name alone says which file is meant, in any room */
  telling: boolean;
  whole: RegExp;
  /** hold only in the file's own room, and near the time it was made */
  short: RegExp[];
  bare?: { to: RegExp; yours: RegExp };
}

const safe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Nothing of a name goes on before or after: "light2-2" is not "light2-20", "light2-20-b" is another file. */
const alone = (body: string) => new RegExp(`(?<![\\w-])${body}(?![\\w-]|\\.\\d)`, 'i');
/** "light-2" and "light2" are one. */
export const plainVoice = (who: string): string => who.toLowerCase().replace(/[^a-z0-9]/g, '');

export const stemOf = (path: string): string => path.slice(path.lastIndexOf('/') + 1).replace(/\.\w+$/, '').replace(/^\d\d-\d{6}-/, '');

/** `voices`: the first words of the departments, and who has spoken in the rooms. */
export function namesOf(path: string, voices: Set<string>): Names {
  const stem = stemOf(path);
  const parts = stem.split(/[-_]/);
  const at = parts.findLastIndex((p) => /^\d+$/.test(p));
  const maker = parts.length > 1 && (voices.has(parts[0].toLowerCase()) || voices.has(parts[0].toLowerCase().replace(/\d+$/, ''))) ? parts[0].toLowerCase() : undefined;
  const telling = at >= 0 && parts.length > 1;
  // A name like "sheet" is a word of the language: it counts only with its ending.
  const whole = telling || parts.length > 2 ? alone(safe(stem)) : alone(safe(path.slice(path.lastIndexOf('/') + 1)));
  const short: RegExp[] = [];
  let bare: Names['bare'];
  if (at >= 0 && maker) {
    const start = parts.slice(0, at + 1).join('-');
    if (!voices.has(plainVoice(start))) short.push(alone(safe(start)));
    const rest = parts.slice(1);
    if (rest.length > 2) {
      short.push(alone(safe(rest.join('-'))));
      if (at === parts.length - 1) short.push(new RegExp(`(?<![\\w-])${rest.slice(0, -1).map(safe).join('\\s+')}\\s*\\(${parts[at]}\\)`, 'i'));
    }
    if (at === 1) {
      const name = maker.replace(/(\d+)$/, '-?$1');
      bare = {
        to: new RegExp(`(?<![\\w-])${name}[,:]\\s*(?:your\\s+)?(?:\\d+\\s+and\\s+)?${parts[at]}(?=(?:\\s+and\\s+\\d+)?\\s*(?:[:;!),]|$|\\.(?!\\d)))`, 'i'),
        yours: new RegExp(`^(?:[\\w-]+[,:]\\s+)?${name.toUpperCase()}\\b[^:]{0,40}:.*\\byour\\s+${parts[at]}(?![\\w-]|[.,]\\d|\\s*(?:s\\b|per|seconds|dots))`, 's'),
      };
    }
  }
  return { stem, maker, telling, whole, short, bare };
}

/** A message to several holds a paragraph for each, set apart by a line, by a bar, or by the next name in capitals. */
const NEXT = /(?<=[.!?'’"”)]) +(?=(?:ALL|[A-Z][A-Z0-9-]{3,})(?:(?:,| and) +[A-Z][A-Z0-9-]{2,})*[,:] )/;
export const paragraphs = (text: string): string[] =>
  text.split(/\n\s*\n|\n(?=[-*] |\d+\. )| +\| +/).flatMap((p) => p.split(NEXT)).map((p) => p.trim()).filter(Boolean);

/** The paragraphs that speak of the file. `near`: the short names hold too. */
export function speaking(n: Names, text: string, near: boolean): string[] {
  return paragraphs(text).filter((p) => n.whole.test(p) || (near && (n.short.some((r) => r.test(p)) || !!n.bare && (n.bare.to.test(p) || n.bare.yours.test(p)))));
}
