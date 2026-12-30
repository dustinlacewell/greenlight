/**
 * The film's tree: its areas in the order of the film, and in each its pieces in the order of its way through. A
 * production may instead keep a timeline.json beside its vision: then the tree is read from that, and the site can change it.
 */
import { DIR, pages } from '../../shared/folders.ts';
import { dailiesOf } from './dailies.ts';
import { list, read } from './studio-disk.ts';
import { areaOrder, readWay, type Piece } from '../../../core/formats/way.ts';
import { wayOf } from '../../../core/production.ts';
import { areasInOrder, piecesOfArea } from '../../../core/rules/film.ts';
import { production } from '../production.ts';
import { plainName } from '../model/studio-words.ts';
import { readTimeline, type RawScene, type RawShot, type Timeline } from '../../../core/formats/timeline.ts';

const shotOf = (area: string, p: Piece): RawShot => ({
  id: `${area}/${p.piece}`, name: p.name || plainName(p.piece), seconds: p.seconds, state: p.state, line: p.happens,
  where: [`${DIR.areas}/${area}/${p.piece}`, `${DIR.output}/${area}/${p.piece}`],
});

function sceneOf(root: string, area: string, sentence: string, bad: string[]): RawScene {
  const home = `${DIR.areas}/${area}`, page = wayOf({ paths: DIR }, area);
  const way = readWay(read(root, page) ?? '', page);
  bad.push(...way.bad);
  const inside = (folder: string) => { const at = list(root, `${home}/${folder}`); return [...at.files, ...at.folders]; };
  const shots = piecesOfArea(way.items, list(root, home).folders, production.notPieces, inside).map((p) => shotOf(area, p));
  return {
    id: area, name: way.title || plainName(area), domain: area, knows: sentence, shelf: [], shots,
    seconds: shots.filter((s) => s.state !== 'dropped').reduce((n, s) => n + s.seconds, 0),
  };
}

/** The films put out to be shown lie in one folder for all pieces: each stands with its own. */
function withDailies(root: string, scenes: RawScene[]): RawScene[] {
  const of = dailiesOf(root, scenes);
  return scenes.map((c) => ({ ...c, shots: c.shots.map((s) => ({ ...s, where: [...s.where, ...(of.get(s.id) ?? [])] })) }));
}

export function filmTree(root: string): Timeline {
  const own = read(root, pages.timeline);
  if (own !== undefined) return { ...readTimeline(own), editable: true };
  const bad: string[] = [];
  const work = read(root, pages.work) ?? '';
  const sentences = areaOrder(work);
  const areas = areasInOrder(work, list(root, DIR.areas).folders);
  const scenes = withDailies(root, areas.map((a) => sceneOf(root, a, sentences.find((o) => o.area === a)?.sentence ?? '', bad)));
  return { title: '', minutes: 0, sections: scenes.length ? [{ id: 'film', name: 'The film', scenes }] : [], elements: [], next: [], bad, editable: false };
}
