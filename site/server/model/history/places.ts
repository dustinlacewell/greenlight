/** Which shot, scene or place in the areas something belongs to, told from where its files lie. Pure. */
import { DIR, inAnyArea, inAreas, short } from '../../../shared/folders.ts';
import type { HistoryPlace } from '../../../shared/history.ts';
import type { RawEffort } from '../../read/efforts.ts';
import type { RawScene } from '../../../../core/formats/timeline.ts';
import { plainName } from '../studio-words.ts';

interface Claim { id: string; depth: number; holds: (path: string) => boolean }
const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function claim(id: string, where: string): Claim {
  const place = short(where);
  const depth = place.split('*')[0].length;
  if (!place.includes('*')) return { id, depth, holds: (p) => p === place || p.startsWith(`${place}/`) };
  const form = new RegExp(`^${escaped(place).replace(/\\\*/g, '[^/]*')}(/|$)`);
  return { id, depth, holds: (p) => form.test(p) };
}

export function placesOf(scenes: RawScene[], efforts: RawEffort[], isFolder: (path: string) => boolean) {
  const found = new Map<string, HistoryPlace>();
  const domains = new Map<string, string>();
  for (const c of scenes) {
    found.set(c.id, { id: c.id, name: c.name, to: `/scene/${encodeURIComponent(c.id)}` });
    if (!domains.has(c.domain) || c.id === c.domain) domains.set(c.domain, c.id);
    for (const s of c.shots) found.set(s.id, { id: s.id, name: s.name, scene: c.id, to: `/shot/${encodeURIComponent(s.id)}` });
  }
  const claims = [...scenes.flatMap((c) => c.shots.flatMap((s) => s.where.map((w) => claim(s.id, w)))), ...scenes.flatMap((c) => c.shelf.map((w) => claim(c.id, w)))]
    .sort((a, b) => b.depth - a.depth);
  /** The scene comes first, then what lies in it. */
  const upTo = (id: string): string[] => { const p = found.get(id); return p ? [...(p.scene ? [p.scene] : []), p.id] : []; };
  const domain = (name: string): string => {
    const id = domains.get(name) ?? name;
    if (!found.has(id)) found.set(id, { id, name: plainName(name) });
    return id;
  };
  function ofPath(path: string): string[] {
    const p = short(path.replace(/\\/g, '/'));
    const own = claims.find((c) => c.holds(p));
    if (own) return upTo(own.id);
    const [area, sub] = (inAnyArea(p) ?? '').split('/');
    if (!area || /\.\w+$/.test(area)) return [];
    // An older folder may hold more than areas: only one that the film has is a place.
    if (inAreas(p) === undefined && !domains.has(area)) return [];
    const scene = domain(area);
    if (!sub || /\.\w+$/.test(sub) || !(isFolder(`${DIR.areas}/${area}/${sub}`) || isFolder(`${DIR.output}/${area}/${sub}`))) return [scene];
    const id = `${area}/${sub}`;
    if (!found.has(id)) found.set(id, { id, name: efforts.find((e) => e.where.some((w) => short(w) === `areas/${id}`))?.name ?? plainName(sub), scene, to: found.get(scene)?.to });
    return [scene, id];
  }
  const ofLinks = (ids: string[]): string[] => upTo(ids.find((id) => found.get(id)?.scene) ?? ids.find((id) => found.has(id)) ?? '');
  const ofEffort = (id?: string): string[] => {
    const e = efforts.find((x) => x.id === id);
    return e ? [...e.where.map(ofPath), ofLinks(e.shots)].find((p) => p.length) ?? [] : [];
  };
  /** The first of them that lies somewhere. */
  const ofAny = (paths: string[]): string[] => paths.map(ofPath).find((p) => p.length) ?? [];
  const named = (ids: Iterable<string>): HistoryPlace[] => {
    const all = [...new Set(ids)].flatMap((id) => found.get(id) ?? []);
    const order = [...found.keys()];
    return all.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  };
  return { ofPath, ofLinks, ofEffort, ofAny, named };
}
export type Places = ReturnType<typeof placesOf>;
