/**
 * The film's tree: its areas in the order of the film, and in each its pieces in the order of its way through. A
 * production may instead keep a timeline.json beside its vision: then the tree is read from that, and the site can change it.
 */
import { DIR, pages } from '../../shared/folders.ts';
import { dailiesOf } from './dailies.ts';
import { list, read } from './studio-disk.ts';
import { areaOrder, readWay, type Piece } from '../../../core/formats/way.ts';
import { plainName } from '../model/studio-words.ts';
import { readTimeline, type RawScene, type RawShot, type Timeline } from '../../../core/formats/timeline.ts';

const shotOf = (area: string, p: Piece): RawShot => ({
  id: `${area}/${p.piece}`, name: p.name || plainName(p.piece), seconds: p.seconds, state: p.state, line: p.happens,
  where: [`${DIR.areas}/${area}/${p.piece}`, `${DIR.output}/${area}/${p.piece}`],
});

function sceneOf(root: string, area: string, sentence: string, bad: string[]): RawScene {
  const page = `${DIR.areas}/${area}/the-way-through.md`;
  const way = readWay(read(root, page) ?? '', page);
  bad.push(...way.bad);
  const known = new Set(way.items.map((p) => p.piece));
  // A folder that the way through does not name yet still holds work.
  const more = list(root, `${DIR.areas}/${area}`).folders.filter((f) => !known.has(f) && isPiece(root, area, f))
    .map((piece): Piece => ({ piece, name: '', seconds: 0, state: 'planned', happens: '' }));
  const shots = [...way.items, ...more].map((p) => shotOf(area, p));
  return {
    id: area, name: way.title || plainName(area), domain: area, knows: sentence, shelf: [], shots,
    seconds: shots.filter((s) => s.state !== 'dropped').reduce((n, s) => n + s.seconds, 0),
  };
}

const isPiece = (root: string, area: string, folder: string): boolean => {
  const at = list(root, `${DIR.areas}/${area}/${folder}`);
  return at.files.includes('idea.md') || at.folders.includes('room');
};

/** The films put out to be shown lie in one folder for all pieces: each stands with its own. */
function withDailies(root: string, scenes: RawScene[]): RawScene[] {
  const of = dailiesOf(root, scenes);
  return scenes.map((c) => ({ ...c, shots: c.shots.map((s) => ({ ...s, where: [...s.where, ...(of.get(s.id) ?? [])] })) }));
}

export function filmTree(root: string): Timeline {
  const own = read(root, pages.timeline);
  if (own !== undefined) return { ...readTimeline(own), editable: true };
  const bad: string[] = [];
  const order = areaOrder(read(root, pages.work) ?? '');
  const there = list(root, DIR.areas).folders;
  const areas = [...order.map((o) => o.area).filter((a) => there.includes(a)), ...there.filter((a) => !order.some((o) => o.area === a))];
  const scenes = withDailies(root, areas.map((a) => sceneOf(root, a, order.find((o) => o.area === a)?.sentence ?? '', bad)));
  return { title: '', minutes: 0, sections: scenes.length ? [{ id: 'film', name: 'The film', scenes }] : [], next: [], bad, editable: false };
}
