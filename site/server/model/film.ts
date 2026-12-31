/** The film's tree with every picture and page hung on it. */
import { greenOf } from './greens.ts';
import { DIR } from '../../shared/folders.ts';
import { marked, pickedSeveral, refused } from '../../../core/formats/answers.ts';
import type { Choice, Element, Media, Page, Scene, Section, Shot } from '../../shared/types.ts';
import type { Grade } from '../../../core/formats/verdicts.ts';
import { expand, type Found } from '../media/files.ts';
import { kindOf } from '../../../core/formats/kinds.ts';
import type { LengthOf } from '../media/lengths.ts';
import type { RawElement, RawScene, RawShot } from '../../../core/formats/timeline.ts';
import { standsAs } from '../../shared/takes.ts';
import { frontMatter } from '../../../core/formats/pages.ts';
import { best } from './best.ts';
import { stamp } from '../../../core/formats/times.ts';
import type { Offered } from '../../../core/rules/choices.ts';
import type { Reader } from '../read/reader.ts';
import type { Sources } from './sources.ts';
import { wayOf } from '../../../core/production.ts';

export type Marks = (found: Found) => Media[];

export function marks(src: Sources): Marks {
  const shown = new Map<string, { ts: number; note: string }>();
  for (const s of src.sent) if ((shown.get(s.file)?.ts ?? 0) <= s.ts) shown.set(s.file, { ts: s.ts, note: s.note });
  const grade = new Map<string, Grade>();
  for (const v of [...src.verdicts].sort((a, b) => a.ts - b.ts)) if (v.file && v.grade) grade.set(v.file, v.grade);
  return ({ path, mtime, size }) => {
    const kind = kindOf(path);
    const s = shown.get(path);
    return kind ? [{ path, kind, mtime, size, shownAt: s?.ts, shownNote: s?.note, grade: grade.get(path) }] : [];
  };
}

/** the most files of one piece that are shown */
const OF_A_PIECE = 160;

/** `used`: the files that lie in the owner's film. They are told also where newer ones have passed the most that is shown. */
function media(root: string, places: string[], mark: Marks, cap: number, used: ReadonlySet<string> = new Set()): Media[] {
  const found = new Map(places.flatMap((p) => expand(root, p, (n) => !!kindOf(n))).map((f) => [f.path, f]));
  const all = [...found.values()].flatMap(mark);
  return all.sort((a, b) => (b.shownAt ?? 0) - (a.shownAt ?? 0) || b.mtime - a.mtime).filter((m, i) => i < cap || used.has(m.path));
}

export function page(r: Reader, path: string, mtime = r.mtime(path)): Page {
  const { head, body } = frontMatter(r.text(path));
  const title = /^# (.+)$/m.exec(body)?.[1] ?? path.slice(path.lastIndexOf('/') + 1, -3);
  return { path, title, text: body.replace(/^\s*# .+\n/, '').trim().slice(0, 30_000), mtime, state: head['state'] };
}

const rank = (p: Page) => (/(idea|concept|aim)\.md$/.test(p.path) ? 0 : /(brief|page|sheet)\.md$/.test(p.path) ? 1 : 2);

function pages(root: string, r: Reader, places: string[]): Page[] {
  const isPage = (n: string) => n.endsWith('.md') && !/(^|\/)talk\.md$/.test(n);
  const found = new Map(places.flatMap((p) => expand(root, p, isPage)).map((f) => [f.path, f]));
  return [...found.values()].map((f) => page(r, f.path, f.mtime)).sort((a, b) => rank(a) - rank(b) || b.mtime - a.mtime).slice(0, 20);
}

/** The offered options, each with its picture or film as it is on the disk now. */
export function choices(r: Reader, src: Sources, offers: readonly Offered[]): Choice[] {
  const mark = marks(src);
  return offers.map(({ shot, at, options }) => {
    const said = src.seen.notes.filter((n) => n.about === shot && n.at >= at).map((n) => n.spoken);
    return {
      thing: shot, ts: stamp(at), refused: refused(said), several: pickedSeveral(said), marked: marked(said),
      options: options.flatMap(({ n, file, note }) => mark({ path: file, size: r.size(file)!, mtime: r.mtime(file) }).map((media) => ({ n, note, media }))),
    };
  });
}

/** How films, pictures and sounds are found and told, the same for a shot and an element. */
function finder(root: string, r: Reader, src: Sources, lengthOf: LengthOf, used: ReadonlySet<string>) {
  const mark = marks(src);
  const timed = (m: Media): Media => (m.kind === 'video' ? { ...m, seconds: lengthOf(m) } : m);
  /** What lies at its places: the versions and tests, the one face, the pages. */
  const at = (raw: RawShot | RawElement) => {
    const { where, pick } = raw;
    const all = media(root, where, mark, 160, used);
    if (pick && !all.some((m) => m.path === pick)) all.unshift(...expand(root, pick, (n) => !!kindOf(n)).flatMap(mark));
    const films = all.map(timed);
    return { media: films, best: best(films, pick, standsAs(raw).includes('audio')), pages: pages(root, r, where) };
  };
  return { mark, timed, at };
}

export function elements(root: string, r: Reader, src: Sources, lengthOf: LengthOf, used: ReadonlySet<string> = new Set()): Element[] {
  const { at } = finder(root, r, src, lengthOf, used);
  return src.timeline.elements.map((raw) => {
    const { where, ...rest } = raw;
    return { ...rest, ...at(raw) };
  });
}

export function film(root: string, r: Reader, src: Sources, lengthOf: LengthOf, used: ReadonlySet<string> = new Set()): Section[] {
  const { mark, timed, at } = finder(root, r, src, lengthOf, used);
  const domains = new Set<string>();
  const shot = (s: RawShot): Shot => {
    const { where, pieces, ...rest } = s;
    const inside = (pieces ?? []).map((p) => ({ name: p.name, media: media(root, p.where, mark, OF_A_PIECE, used).map(timed) })).filter((p) => p.media.length);
    const green = src.timeline.editable ? rest.green : greenOf(src.notes, s.id);
    return { ...rest, ...(green ? { green } : {}), ...at(s), ...(inside.length ? { pieces: inside } : {}) };
  };
  const scene = (s: RawScene): Scene => {
    const shots = s.shots.map(shot);
    const brief = wayOf({ paths: DIR }, s.domain);
    const first = !domains.has(s.domain);
    domains.add(s.domain);
    const shelf = media(root, s.shelf, mark, 48);
    return {
      id: s.id, name: s.name, seconds: s.seconds, domain: s.domain, knows: s.knows, shots, shelf,
      brief: first && r.mtime(brief) ? page(r, brief) : undefined,
      best: best(shots.filter((x) => x.state !== 'dropped').flatMap((x) => (x.best ? [x.best] : []))),
    };
  };
  return src.timeline.sections.map((s) => ({ id: s.id, name: s.name, scenes: s.scenes.map(scene) }));
}
