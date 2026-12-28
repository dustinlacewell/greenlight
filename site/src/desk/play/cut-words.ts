/** Their words, cut where a speaker would draw breath. A cut is always seen: "…". What stays is never changed. Pure. */

/** Words that nobody stops on. */
const HANGING = /\s+(?:a|an|the|and|or|but|so|of|to|in|on|at|with|for|from|is|are|was|be|it|its|it's|that|this|than|as|by|I|i|my|your|we|you|they|not|very|too)$/;
/** Before a new thought, or after a comma. */
const BREATH = /[,;:](?=\s)|\s(?=(?:and|but|or|because|so|then|while|which|where|when|rather|instead)\s)/g;

function atWord(words: string, most: number): string {
  let cut = words.slice(0, words.lastIndexOf(' ', most) > 0 ? words.lastIndexOf(' ', most) : most);
  while (HANGING.test(cut)) cut = cut.replace(HANGING, '');
  return cut;
}

/** As many whole sentences as fit; else to a breath, if half of the room is used by then; else whole words. */
export function cutWords(words: string, most: number): string {
  if (words.length <= most) return words;
  let end = 0;
  for (const m of words.matchAll(/[.!?]+(?=\s)/g)) if (m.index + m[0].length <= most) end = m.index + m[0].length;
  if (!end) for (const m of words.matchAll(BREATH)) if (m.index <= most && m.index >= most / 2) end = m.index;
  return `${(end ? words.slice(0, end) : atWord(words, most)).replace(/[,;:\s]+$/, '')} …`;
}

const FEWEST_LETTERS = 8;
const seen = (words: string, end: number) => (end >= words.length ? words : `${words.slice(0, end).replace(/[,;:\s]+$/, '')} …`);

/** The ways to stop where a thought ends. `whole`: after the first, the first two … sentences; `parts`: inside the first one, shortest first. */
export function thoughts(words: string): { whole: string[]; parts: string[] } {
  const ends = [...words.matchAll(/(?<!\.)[.!?]+(?=\s)/g)].filter((m) => m[0] !== '...').map((m) => m.index + m[0].length);
  const whole = [...ends, words.length].map((end) => seen(words, end));
  const first = ends[0] ?? words.length;
  const parts = [...words.slice(0, first).matchAll(BREATH)].filter((m) => m.index >= FEWEST_LETTERS).map((m) => seen(words, m.index));
  return { whole, parts };
}
