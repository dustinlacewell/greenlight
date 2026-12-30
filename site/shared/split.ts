/**
 * The film in two parts, so that a phone shows it before all of it has come: what the first screen needs, and the long
 * words (the crew's talk, the pages). Pure.
 */
import type { Page, Scene, State } from './types.ts';

export interface Words {
  entries: Record<string, string>;
  pages: Record<string, string>;
}

/** What the patron said and what was shown to them is short, and the first screen is made of it. */
const LONG = new Set(['maker', 'director']);

const withPages = (state: State, page: (p: Page) => Page): Pick<State, 'sections' | 'elements'> => {
  const scene = (c: Scene): Scene => ({
    ...c, brief: c.brief && page(c.brief), shots: c.shots.map((s) => ({ ...s, pages: s.pages.map(page) })),
  });
  return {
    sections: state.sections.map((s) => ({ ...s, scenes: s.scenes.map(scene) })),
    elements: state.elements.map((e) => ({ ...e, pages: e.pages.map(page) })),
  };
};

export function split(state: State): { first: State; words: Words } {
  const words: Words = { entries: {}, pages: {} };
  const first: State = {
    ...state,
    entries: state.entries.map((e) => {
      if (!LONG.has(e.kind)) return e;
      words.entries[e.id] = e.body;
      return { ...e, body: '' };
    }),
    ...withPages(state, (p) => {
      words.pages[p.path] = p.text;
      return { ...p, text: '' };
    }),
  };
  return { first, words };
}

/** The whole film again. Words that have not come yet stay empty. */
export function join(first: State, words?: Words): State {
  if (!words) return first;
  return {
    ...first,
    entries: first.entries.map((e) => (e.id in words.entries ? { ...e, body: words.entries[e.id] } : e)),
    ...withPages(first, (p) => ({ ...p, text: words.pages[p.path] ?? p.text })),
  };
}
