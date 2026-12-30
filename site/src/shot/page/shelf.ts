/** What lies on the shelf of a shot or an element: its versions, then its tests by subject, each thing once. Pure. */
import type { Cut } from '../../../shared/cut.ts';
import { shotVersions, type Version } from '../../../shared/takes.ts';
import type { Media } from '../../../shared/types.ts';
import type { Versioned } from '../../film-index.ts';
import type { Lying } from '../../room/lying.ts';

export interface Thing extends Lying { media: Media; version?: Version }
export interface Subject { name: string; things: Thing[] }
export interface Shelf {
  versions: Thing[];
  work: Subject[];
  /** all of them in the order they lie there, as the arrows walk */
  all: Thing[];
}

const newestFirst = (a: Media, b: Media) => b.mtime - a.mtime || b.path.localeCompare(a.path);
/** "boat-shed_2.jpg" is "Boat shed 2". */
export function nameOf(path: string): string {
  const words = path.slice(path.lastIndexOf('/') + 1).replace(/\.[^.]+$/, '').replace(/[-_\s]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Films are numbered in the order they were made; a picture and a sound have names of their own. */
function numbered(media: Media[], title: (test: string) => string): Thing[] {
  const films = media.filter((m) => m.kind === 'video').length;
  let n = films;
  return [...media].sort(newestFirst).map((m) => {
    if (m.kind !== 'video') return { media: m, name: nameOf(m.path), title: nameOf(m.path) };
    const name = films > 1 ? `Test ${n--}` : 'Test';
    return { media: m, name, title: title(name) };
  });
}

export function shelfOf(made: Versioned, stands: Cut['stands']): Shelf {
  const versions = shotVersions(made, stands).map((version): Thing => ({ media: version.media, name: `Version ${version.n}`, title: `Version ${version.n}`, version, ...(version.current && { badge: 'Current' }) }));
  const there = new Set(versions.map((t) => t.media.path));
  const left = (media: Media[]) => media.filter((m) => !there.has(m.path) && there.add(m.path));
  const named = (made.pieces ?? []).map(({ name, media }): Subject => ({ name, things: numbered(left(media), (test) => `${name}, ${test.toLowerCase()}`) }));
  const rest = left(made.media);
  const of = (name: string, kind: Media['kind']): Subject => ({ name, things: numbered(rest.filter((m) => m.kind === kind), (test) => test) });
  const work = [...named, of('Tests', 'video'), of('Stills', 'image'), of('Sounds', 'audio')].filter((s) => s.things.length);
  return { versions, work, all: [...versions, ...work.flatMap((s) => s.things)] };
}

/** What its page opens with: its current version, else the first thing one can look at. */
export function firstOf({ versions, all }: Shelf): Thing | undefined {
  return versions.find((t) => t.version!.current) ?? all.find((t) => t.media.kind !== 'audio');
}

/** The next one to look at, up or down the shelf; a sound is passed over unless it is a version. */
export function beside({ all }: Shelf, file: string | undefined, by: 1 | -1): Thing | undefined {
  const seen = all.filter((t) => t.media.kind !== 'audio' || t.version);
  const at = seen.findIndex((t) => t.media.path === file);
  return at < 0 ? undefined : seen[at + by];
}
