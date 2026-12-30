/** Which things of the film a piece of writing is about, found from the paths and names it carries. Pure. */
import { inAnyArea } from '../../shared/folders.ts';
import type { RawScene, Timeline } from '../../../core/formats/timeline.ts';
import { escaped } from '../../../core/formats/text.ts';
import { asShot, isAbout, under, type About as OfShot } from '../../../core/rules/shots.ts';

/** `kind`: the verdict page it stands on, a kind of place. */
export interface About extends OfShot { kind?: string }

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
  return !!a.text && /^The /.test(scene.name) && new RegExp(`\\b${escaped(scene.name)}\\b`, 'i').test(a.text);
}

/**
 * Shot ids where one matches, else the scene's id; and the ids of the elements it is about, by their places or ids.
 * Nothing: it is about the film as a whole. Shots stand first: the words may name the scene a shot was moved out of.
 */
export function link(timeline: Timeline, a: About): string[] {
  const found: string[] = [];
  const scenes: string[] = [];
  const seen = new Set<string>();
  for (const scene of timeline.sections.flatMap((s) => s.scenes)) {
    const first = !seen.has(scene.domain);
    seen.add(scene.domain);
    const shots = scene.shots.filter((s) => isAbout(s, a)).map((s) => s.id);
    if (shots.length) found.push(...shots);
    else if (sceneMatch(scene, first, a)) scenes.push(scene.id);
  }
  return [...found, ...elementsAbout(timeline, a), ...scenes];
}
/** The ids of the elements it is about. */
export const elementsAbout = (timeline: Timeline, a: About): string[] => timeline.elements.filter((e) => isAbout(asShot(e), a)).map((e) => e.id);
