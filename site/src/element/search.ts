/** Finding elements: by what one types on the tab, and the close ones while a new one is named. Pure. */
import type { Element } from '../../shared/types.ts';
import type { Index } from '../film-index.ts';

/** Its name, its earlier names, its line, and the names of the shots, scenes and elements linked with it. */
function textOf(element: Element, index: Index): string {
  const linked = [...index.usedBy(element.id), ...index.madeWith(element)];
  const scenes = linked.flatMap((v) => index.sceneOf(v.id) ?? []);
  return [element.name, ...(element.was ?? []), element.line, ...linked.map((v) => v.name), ...scenes.map((s) => s.name)].join('\n').toLowerCase();
}

const wordsOf = (typed: string): string[] => typed.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Those that have every word that was typed, in any order. */
export function searched(elements: Element[], index: Index, typed: string): Element[] {
  const words = wordsOf(typed);
  return words.length ? elements.filter((e) => { const text = textOf(e, index); return words.every((w) => text.includes(w)); }) : elements;
}

/** Words that say nothing about what a thing is. */
const PLAIN = new Set(['the', 'and', 'with', 'from', 'for', 'into']);
const telling = (text: string) => wordsOf(text).filter((w) => w.length > 2 && !PLAIN.has(w));
/** "planet" and "planets" are one word here. */
const alike = (a: string, b: string) => a.startsWith(b) || b.startsWith(a);

/** Up to three elements that may already be what is being named: a word of theirs is in the name, or two in their line. */
export function closeTo(elements: Element[], name: string): Element[] {
  const typed = telling(name);
  const scored = elements.map((element) => {
    const names = telling([element.name, ...(element.was ?? [])].join(' '));
    const line = telling(element.line);
    const score = typed.reduce((n, w) => n + (names.some((o) => alike(w, o)) ? 2 : line.some((o) => alike(w, o)) ? 1 : 0), 0);
    return { element, score };
  });
  return scored.filter((s) => s.score >= 2).sort((a, b) => b.score - a.score).slice(0, 3).map((s) => s.element);
}
