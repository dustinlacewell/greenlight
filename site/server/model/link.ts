/** Which things of the film a piece of writing is about, found from the paths and names it carries. Pure. */
import { inAnyArea } from '../../shared/folders.ts';
import type { RawScene, RawShot, Timeline } from '../read/timeline.ts';

export interface About {
  /** the picture or film it is about */
  file?: string;
  /** the page it was written in */
  source?: string;
  text?: string;
  /** the verdict page it stands on: a kind of place */
  kind?: string;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function under(path: string, pattern: string): boolean {
  const p = pattern.replace(/\/+$/, '');
  if (!p.includes('*')) return path === p || path.startsWith(`${p}/`);
  return new RegExp(`^${escape(p).replace(/\\\*/g, '[^/]*')}(/.*)?$`, 'i').test(path);
}

/** Where the work on a shot lies: its own places, and those of the tries that lie inside it. */
const placesOf = (shot: RawShot) => [...shot.where, ...(shot.pieces ?? []).flatMap((p) => p.where)];

function named(shot: RawShot, text: string): boolean {
  const capitals = shot.name === shot.name.toUpperCase();
  const byName = shot.name.length >= 4 && new RegExp(`\\b${escape(shot.name)}\\b`, capitals ? '' : 'i').test(text);
  const byId = shot.id.includes('-') && new RegExp(`(^|[^\\w-])${escape(shot.id)}($|[^\\w-])`).test(text);
  return byName || byId || placesOf(shot).some((w) => w.includes('/') && text.includes(w.replace(/\*.*$/, '')));
}

function shotMatch(shot: RawShot, a: About): boolean {
  const paths = [a.file, a.source].filter((p): p is string => !!p);
  if (paths.some((p) => p === shot.pick || placesOf(shot).some((w) => under(p, w)))) return true;
  return !!a.text && named(shot, a.text);
}

function sceneMatch(scene: RawScene, first: boolean, a: About): boolean {
  const own = scene.domain === scene.id || (first && scene.domain !== 'whole');
  if (a.kind && (a.kind === scene.id || (own && a.kind === scene.domain))) return true;
  for (const p of [a.file, a.source]) {
    if (!p) continue;
    const base = p.slice(p.lastIndexOf('/') + 1);
    if (base === scene.id || base.startsWith(`${scene.id}-`) || base.startsWith(`${scene.id}.`)) return true;
    if (own && inAnyArea(p)?.startsWith(`${scene.domain}/`)) return true;
    if (scene.shelf.some((s) => under(p, s))) return true;
  }
  return !!a.text && /^The /.test(scene.name) && new RegExp(`\\b${escape(scene.name)}\\b`, 'i').test(a.text);
}

/**
 * Shot ids where one matches; else the scene's id. Nothing: it is about the film as a whole. Shots stand first: the
 * words may name the scene a shot was moved out of.
 */
export function link(timeline: Timeline, a: About): string[] {
  const found: string[] = [];
  const scenes: string[] = [];
  const seen = new Set<string>();
  for (const scene of timeline.sections.flatMap((s) => s.scenes)) {
    const first = !seen.has(scene.domain);
    seen.add(scene.domain);
    const shots = scene.shots.filter((s) => shotMatch(s, a)).map((s) => s.id);
    if (shots.length) found.push(...shots);
    else if (sceneMatch(scene, first, a)) scenes.push(scene.id);
  }
  return [...found, ...scenes];
}
