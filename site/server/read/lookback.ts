import { inAnyArea } from '../../shared/folders.ts';
import { learnedSaid, namedChanges, type NamedChange } from '../../../core/formats/lookbacks.ts';
import { frontMatter } from '../../../core/formats/pages.ts';

export interface LookBack {
  what: string; who: string; body: string;
  from: string;
  /** as its head names it: "light and sky" */
  department: string;
  /** its one sentence for the patron */
  learned?: string;
  changes: NamedChange[];
  /** the folders of shots it names, as it names them */
  places: string[];
}

/** open/look-backs/*.md as the site shows it. Pure. */
export function readLookBack(text: string): LookBack {
  const { head, body } = frontMatter(text);
  const learned = learnedSaid(body);
  return {
    what: head['what'] ?? '',
    who: whoWrote(head['from'] ?? ''),
    body: body.replace(/^# .*\n/m, '').trim(),
    from: head['from'] ?? '',
    department: head['department'] ?? '',
    ...(learned ? { learned } : {}),
    changes: namedChanges(body),
    places: [...text.matchAll(/(?<![\w/.-])[\w-]+(?:\/[\w.-]+)+/g)].map((m) => m[0].replace(/[./]+$/, '')).filter((p) => inAnyArea(p) !== undefined),
  };
}

/** "the science maker on ...", "the maker of areas/harbour/first-boat/sound" -> a short name. */
export function whoWrote(from: string): string {
  const path = /maker of [\w./-]*\/([\w-]+)/.exec(from);
  if (path) return `${path[1].replace(/-/g, ' ')} maker`;
  return /^the (.+?)(?: on | who |,|;|$)/.exec(from)?.[1] ?? 'maker';
}
