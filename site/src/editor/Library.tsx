/** All the shots there are, scene by scene: found by words, by scene, or by not being in the film yet. A tile is a shot, and shows its current version. */
import { memo, useMemo, useSyncExternalStore } from 'react';
import type { Media } from '../../shared/types.ts';
import { scrubCell } from '../../shared/scrub.ts';
import { length } from '../ui/format.ts';
import type { Editor } from './editor.ts';
import { faceUrl, sheetOf } from './sheets.ts';
import { Sign } from './signs.tsx';
import { find, shelves, type Tile } from './tiles.ts';
import { useEditor } from './use.ts';

/** The second of this shot that is looked at, here or in the picture. */
const secondOn = ({ over, alone }: Editor, shot: string): number | undefined =>
  (over && 'tile' in over && over.tile.shot.id === shot ? over.second : alone?.tile.shot.id === shot ? alone.second : undefined);

/** Its small picture; its own frames as soon as one is on it, with a line where one is. */
function Face({ editor, shot, film }: { editor: Editor; shot: string; film: Media }) {
  useSyncExternalStore((f) => editor.on('run', f), () => `${secondOn(editor, shot)} ${!!sheetOf(film)}`, () => '');
  const second = secondOn(editor, shot);
  const sheet = second === undefined ? undefined : sheetOf(film);
  const cell = sheet && scrubCell(sheet.grid, second!);
  const share = (n: number, of: number) => (of > 1 ? (100 * n) / (of - 1) : 0);
  return (
    <i>
      <img src={faceUrl(film)} alt="" loading="lazy" decoding="async" draggable={false} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
      {sheet && cell && <s style={{ aspectRatio: `${sheet.grid.width} / ${sheet.grid.height}`, backgroundImage: `url("${sheet.url}")`, backgroundSize: `${sheet.grid.columns * 100}% ${sheet.grid.rows * 100}%`,
        backgroundPosition: `${share(cell.column, sheet.grid.columns)}% ${share(cell.row, sheet.grid.rows)}%` }} />}
      {second !== undefined && !!film.seconds && <em style={{ left: `${100 * Math.min(1, second / film.seconds)}%` }} />}
    </i>
  );
}

const Card = memo(function Card({ editor, tile, inFilm, open }: { editor: Editor; tile: Tile; inFilm: boolean; open: boolean }) {
  const { shot, film } = tile;
  const long = film?.seconds ? length(film.seconds) : '';
  return (
    <div className={`ed-card${film ? '' : ' bare'}${inFilm ? ' in' : ''}${open ? ' open' : ''}`} tabIndex={0} role="button" data-shot={shot.id}
      aria-label={[shot.name, film ? long : 'not filmed yet', inFilm ? 'in the film' : ''].filter(Boolean).join(', ')} title={inFilm ? `${shot.name}. In the film` : shot.name}>
      {film ? <Face editor={editor} shot={shot.id} film={film} /> : <i>Not filmed yet</i>}
      {open && !editor.fixed && <button className="ed-put" aria-label="Put it into the film" onClick={() => editor.add(tile)}><Sign name="plus" /></button>}
      <p><b>{shot.name}</b><span>{long}</span></p>
    </div>
  );
});

export function Library() {
  const editor = useEditor();
  const { tiles, wanted, alone } = editor;
  const inFilm = editor.inFilm();
  const names = [...inFilm].sort().join('\n');
  const found = useMemo(() => shelves(find(tiles, wanted, new Set(names.split('\n')))), [tiles, wanted, names]);
  const want = (next: Partial<typeof wanted>) => { editor.wanted = { ...wanted, ...next }; editor.tell('film'); };
  return (
    <section className="ed-lib" data-help={editor.fixed ? 'Every shot there is, as it stands today. Press one to see it, twice to open its page.' : 'Every shot there is, as it stands today. Press one to see it, twice to open its page, or drag it onto the line to put it into the film.'}>
      <header>
        <h2 className="panel-name">Shots</h2>
        <input type="search" placeholder="Find a shot" aria-label="Find a shot" value={wanted.words} onChange={(e) => want({ words: e.target.value })} />
        <select aria-label="Which scene" value={wanted.scene} onChange={(e) => want({ scene: e.target.value })}>
          <option value="">All scenes</option>
          {shelves(tiles).map(({ scene }) => <option key={scene.id} value={scene.id}>{scene.name}</option>)}
        </select>
        <label className="ed-only"><input type="checkbox" checked={wanted.only} onChange={(e) => want({ only: e.target.checked })} />Not in the film</label>
      </header>
      <div className="ed-shelf">
        {found.map(({ scene, tiles: list }) => (
          <section key={scene.id} className="ed-of">
            <h3>{scene.name}</h3>
            <div className="ed-set">{list.map((t) => <Card key={t.shot.id} editor={editor} tile={t} inFilm={inFilm.has(t.shot.id)} open={alone?.tile.shot.id === t.shot.id} />)}</div>
          </section>
        ))}
        {!found.length && <p className="ed-none">{tiles.length ? 'No shot like that.' : 'There is no shot yet.'}</p>}
      </div>
    </section>
  );
}
