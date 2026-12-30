/**
 * /api/studio/made/<shot>: how one shot was made, read on request from the pages, talks and pictures the crew wrote.
 * Nothing is typed for it. A piece that is not there is left out.
 */
import { idIn } from './door-id.ts';
import { filmTree } from './film-tree.ts';
import { cap, plain } from '../model/made-words.ts';
import { homeOf, makersOf } from '../model/made-talks.ts';
import type { Made, MadePic, MadeWork } from '../model/made-types.ts';
import type { TalkRow } from '../model/studio-talks.ts';
import { lanes } from './made-lanes.ts';
import { cause, pageText, shown, until, verdicts, worksOf } from './made-shot.ts';
import { versions } from './made-versions.ts';
import { front, heading } from './studio-parse.ts';
import { rows } from './studio-record.ts';
import type { StudioAnswer } from './studio.ts';
import { readTimeline, versionedOf } from '../../../core/formats/timeline.ts';

interface Shot { id: string; name: string; scene: string; where: string[]; claimed: string[] }

function shotOf(root: string, id: string): Shot | undefined {
  const tree = filmTree(root);
  const scenes = tree.sections.flatMap((s) => s.scenes);
  const claimed = versionedOf(tree).flatMap((s) => s.where);
  for (const scene of scenes) {
    const shot = scene.shots.find((s) => s.id === id);
    if (shot) return { id, name: shot.name, scene: scene.id, where: shot.where, claimed };
  }
  const element = tree.elements.find((e) => e.id === id);
  if (element) return { id, name: element.name, scene: '', where: element.where, claimed };
}

async function work(root: string, shot: Shot, id: string, talks: TalkRow[]): Promise<MadeWork | undefined> {
  const page = pageText(root, id);
  const folder = id.split('/')[1];
  const makers = makersOf(talks);
  const said = verdicts(root);
  const title = plain(heading(front(page).body) ?? (folder === shot.id ? shot.name : cap(folder.replace(/-/g, ' '))));
  if (!makers.length) return;
  const out = shown(root, id, page, said);
  return {
    id, title, cause: cause(root, `${title} ${folder}`, id.split('/')[0], page, talks, said), ...out,
    lanes: { hour: makers[0].start.slice(11, 16), lanes: await lanes(root, id, makers) },
    until: out.films ? undefined : until(root, [shot.id, folder, shot.scene]),
  };
}

export async function made(root: string, id: string): Promise<Made | undefined> {
  const shot = shotOf(root, id);
  if (!shot) return;
  const record = rows(root);
  const last = (w: string) => record.filter((r) => homeOf(r) === w).map((r) => r.last).sort().at(-1) ?? '';
  const works: MadeWork[] = [];
  // The newest work first: it is the one that stands open.
  for (const w of worksOf(root, shot.where, shot.claimed).sort((a, b) => last(b).localeCompare(last(a)))) {
    const made = await work(root, shot, w, record.filter((r) => homeOf(r) === w));
    if (made) works.push(made);
  }
  const rough = JSON.stringify(works).includes('"rough":true') || undefined;
  return { shot: id, name: shot.name, works, versions: works.length ? undefined : versions(root, shot.where), rough };
}

/** `makers`: so many worked on it. Where no maker is known: `seen`, so many versions the patron saw, and `pic`, the first of them. */
export interface WorkOn { makers: number; seen: number; pic?: MadePic }

/** Whether there is anything at all to show, told without reading a picture: a shot with nothing has no tab. */
export function workOn(root: string, id: string): WorkOn | undefined {
  const shot = shotOf(root, id);
  if (!shot) return;
  const record = rows(root);
  const makers = worksOf(root, shot.where, shot.claimed).reduce((n, w) => n + makersOf(record.filter((r) => homeOf(r) === w)).length, 0);
  if (makers) return { makers, seen: 0 };
  const steps = versions(root, shot.where)?.steps;
  return steps && { makers, seen: steps.length, pic: steps[0].pic };
}

const KEPT_MS = 5000;
const held = new Map<string, { at: number; value: Promise<Made | undefined> }>();

export async function madeAnswer(root: string, url: URL): Promise<StudioAnswer> {
  const id = idIn(url);
  if (!id) return { status: 404, body: { error: 'no such door' } };
  if (url.searchParams.has('has')) return { status: 200, body: { has: !!workOn(root, id) } };
  const key = `${root}|${id}`;
  let have = held.get(key);
  if (!have || Date.now() - have.at >= KEPT_MS) {
    if (held.size > 100) held.clear();
    held.set(key, (have = { at: Date.now(), value: made(root, id) }));
    have.value.catch(() => held.delete(key));
  }
  const value = await have.value;
  return value ? { status: 200, body: value } : { status: 404, body: { error: 'no such shot' } };
}
