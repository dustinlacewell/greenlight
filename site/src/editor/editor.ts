/**
 * The Film page's own state and what can be done with it: where one is, what is chosen, how large the line is. The film
 * itself lies in keeper.ts, its places in layout.ts, its picture in screen.ts; the parts of the page draw what is here.
 */
import { addScene, removeScene, renameScene, splitScene, takeOut, trimClip, type Cut } from '../../shared/cut.ts';
import { filmTime, type Laid } from '../../shared/film-time.ts';
import type { Media, State } from '../../shared/types.ts';
import { play as openPlayer } from '../play/open.ts';
import { production } from '../production.ts';
import { go } from '../route.ts';
import { open } from '../things/open.ts';
import { fileThing } from '../things/thing.ts';
import { length } from '../ui/format.ts';
import { isPhone } from '../ui/useNarrow.ts';
import { NEW_SCENE, nudged, putAt, sceneNudged } from './drop.ts';
import { keeper, onKept } from './keeper.ts';
import { boxAt, cuts, fitScale, layOut, MOST, secondOf, timeAt, xOf, type Box, type Layout } from './layout.ts';
import { makeScreen } from './screen.ts';
import { onSheets } from './sheets.ts';
import { EVERY, tilesOf, type Tile, type Wanted } from './tiles.ts';

/** `run`: every frame while it plays, else each time one is elsewhere. `film`: anything else. */
type Channel = 'film' | 'run';
export type Over = { tile: Tile; second: number } | { time: number };
export interface Row { text: string; key?: string; do: () => void }
export type Rows = (Row | null)[];
/** `shot`: whose page its name opens */
export interface Seen { media?: Media; second: number; shot?: string; name: string; sub: string }

export const shotPage = (shot: string): string => `/shot/${encodeURIComponent(shot)}`;

const PHONE_SCALE = 6;
const PHONE_LOW = .8;
export const EDGE = 24;

export class Editor {
  /** every shot there is */
  tiles: Tile[] = [];
  layout: Layout = { clips: [], scenes: [], seconds: 0, width: 0 };
  scale = 1;
  whole = true;
  time = 0;
  selected?: string;
  /** one shot of the library on its own in the picture */
  alone?: { tile: Tile; second: number };
  over?: Over;
  /** the film as the hand would leave it, and what it holds */
  view?: Cut;
  held?: string;
  gliding = false;
  /** the clip whose edge is in the hand, and the second it shows */
  trimmed?: { id: string; second: number };
  naming?: { id: string; fresh: boolean };
  menu?: { rows: Rows; x: number; y: number };
  quiet = false;
  wanted: Wanted = EVERY;
  width = 0;
  roll?: HTMLElement;
  /** puts back what is in the hand; false where it holds nothing */
  letGo?: () => boolean;
  readonly fixed = production.readonly;
  private state?: State;
  private versions = { film: 0, run: 0 };
  private listeners = { film: new Set<() => void>(), run: new Set<() => void>() };

  readonly screen = makeScreen({
    time: (part, second) => {
      if (this.alone) this.alone = { ...this.alone, second };
      else this.time = this.parts()[part].laid.start + second;
      this.follow(true);
      this.tell('run');
    },
    end: () => { if (!this.alone) this.time = this.layout.seconds; this.look(); this.tell('film'); },
  }, !production.away);

  constructor() {
    onKept(() => { this.lay(); this.look(); });
    onSheets(() => { this.screen.refresh(); this.tell('film'); });
  }

  /* Telling the page. */
  on(channel: Channel, f: () => void): () => void { this.listeners[channel].add(f); return () => { this.listeners[channel].delete(f); }; }
  version(channel: Channel): number { return this.versions[channel] + (channel === 'run' ? this.versions.film : 0); }
  tell(channel: Channel): void {
    this.versions[channel]++;
    for (const f of this.listeners.run) f();
    if (channel === 'film') for (const f of this.listeners.film) f();
  }

  /* The film. */
  get phone(): boolean { return isPhone(); }
  get playing(): boolean { return this.screen.playing; }
  get canUndo(): boolean { return keeper.canUndo; }
  get canRedo(): boolean { return keeper.canRedo; }
  get said(): string { return keeper.said; }
  get stuck(): boolean { return keeper.stuck; }
  get cut(): Cut { return keeper.now; }
  hush(): void { keeper.hush(); }
  /** The page is left: where one was stays. */
  leave(): void { this.screen.stop(); [this.over, this.menu, this.naming, this.view] = [undefined, undefined, undefined, undefined]; }

  bring(state: State): void {
    if (state === this.state) return;
    this.state = state;
    keeper.arrive(state.cut);
    if (this.alone) this.alone = { ...this.alone, tile: this.tileOf(this.alone.tile.shot.id) ?? this.alone.tile };
    this.lay();
    this.look();
  }
  private crew = () => (this.state?.sections ?? []).flatMap((s) => s.scenes);
  timed = (cut: Cut) => filmTime(cut, this.crew());
  layOut = (cut: Cut): Layout => layOut(this.timed(cut), this.scale);
  /** The places anew, from the film or from what the hand would make of it. */
  lay(): void {
    if (!this.state) return;
    this.tiles = tilesOf(this.crew(), keeper.now.stands);
    if (this.whole && !this.view) this.scale = this.phone ? PHONE_SCALE : this.fit();
    this.layout = this.layOut(this.view ?? keeper.now);
    if (!this.view) this.time = Math.min(this.time, this.layout.seconds);
    if (this.selected && !this.layout.clips.some((b) => b.laid.clip.id === this.selected)) this.selected = undefined;
    this.tell('film');
    this.follow();
  }
  change(next: Cut): void {
    [this.view, this.menu] = [undefined, undefined];
    this.stop();
    keeper.change(next);
    this.lay();
    this.look();
  }
  undo(): void { this.stop(); keeper.undo(); }
  redo(): void { this.stop(); keeper.redo(); }

  tileOf = (shot: string): Tile | undefined => this.tiles.find((t) => t.shot.id === shot);
  boxOf = (id?: string): Box | undefined => this.layout.clips.find((b) => b.laid.clip.id === id);
  /** The shots that lie in the film. */
  inFilm = (): ReadonlySet<string> => new Set(keeper.now.scenes.flatMap((s) => s.clips.map((c) => c.shot)));

  /* What is seen. */
  private at(box: Box | undefined, time: number): Seen {
    if (!box) return { second: 0, name: '', sub: '' };
    return { media: box.laid.film, second: secondOf(box, time), shot: box.laid.shot.id, name: box.laid.shot.name, sub: this.layout.scenes[box.scene].scene.name };
  }
  seen(): Seen {
    const { over, alone, trimmed } = this;
    const box = trimmed && this.boxOf(trimmed.id);
    if (box) return { media: box.laid.film, second: trimmed.second, shot: box.laid.shot.id, name: box.laid.shot.name, sub: length(box.laid.seconds) };
    const own = ({ shot, film }: Tile, second: number, sub: string): Seen => ({ media: film, second, shot: shot.id, name: shot.name, sub });
    if (over && 'tile' in over) return own(over.tile, over.second, length(over.second));
    if (over) return this.at(boxAt(this.layout, over.time), over.time);
    if (alone) return own(alone.tile, alone.second, alone.tile.scene.name);
    return this.at(boxAt(this.layout, this.time), this.time);
  }
  look(): void {
    if (this.playing) return;
    const { media, second } = this.seen();
    this.screen.show(media && { media, second });
    this.tell('run');
  }
  hover(over?: Over): void {
    if (this.playing || (!over && !this.over)) return;
    this.over = over;
    this.look();
  }

  /* Where one is. */
  private parts = (): Box[] => this.layout.clips.filter((b) => b.laid.film && b.laid.seconds > 0);
  stop(): void { if (this.playing) { this.screen.stop(); this.tell('film'); } }
  play(): void {
    if (this.playing) { this.stop(); this.look(); return; }
    this.over = undefined;
    if (this.alone) return this.playAlone(this.alone);
    if (!this.layout.seconds) return;
    if (production.away) return openPlayer();
    if (this.time >= this.layout.seconds - .05) this.time = 0;
    const parts = this.parts();
    const at = parts.indexOf(boxAt(this.layout, this.time)!);
    this.screen.start(parts.map(({ laid }) => ({ media: laid.film!, from: laid.from, to: laid.from + laid.seconds })), at, parts[at].laid.from + this.time - parts[at].laid.start);
    this.tell('film');
  }
  private playAlone({ tile: { film, shot }, second }: { tile: Tile; second: number }): void {
    if (!film) return;
    if (production.away) return open(fileThing(film.path, { name: shot.name }));
    const to = film.seconds ?? Infinity;
    this.screen.start([{ media: film, from: 0, to }], 0, second > to - .2 ? 0 : second);
    this.tell('film');
  }
  seek(time: number): void {
    const ran = this.playing;
    this.screen.stop();
    [this.alone, this.over] = [undefined, undefined];
    this.time = Math.max(0, Math.min(this.layout.seconds, time));
    this.follow();
    this.look();
    this.tell('film');
    if (ran) this.play();
  }
  /** To the next cut, or the one before. */
  step(by: -1 | 1): void {
    const all = cuts(this.layout);
    const next = by > 0 ? all.find((c) => c > this.time + .05) : all.findLast((c) => c < this.time - .05);
    if (next !== undefined) this.seek(next);
  }
  /** One shot on its own, from a second of it; it plays. */
  openAlone(tile: Tile, second = 0): void {
    this.screen.stop();
    [this.alone, this.selected, this.over] = [{ tile, second }, undefined, undefined];
    this.look();
    this.play();
    this.tell('film');
  }
  closeAlone(): void {
    if (!this.alone) return;
    this.screen.stop();
    this.alone = undefined;
    this.look();
    this.tell('film');
  }
  select(id?: string): void { this.selected = id; this.tell('film'); }
  mute(): void { this.quiet = !this.quiet; this.screen.loud(this.quiet ? 0 : 1); this.tell('film'); }

  /* The line. */
  /** On a phone the line runs under a playhead that stands still in the middle. */
  get pad(): number { return this.phone ? this.width / 2 : 0; }
  private get room(): number { return Math.max(100, this.width - EDGE); }
  get laneWidth(): number { return this.phone ? this.layout.width + 2 * this.pad : Math.max(this.width - EDGE, this.layout.width); }
  get overflows(): boolean { return !this.phone && this.layout.width > this.width - EDGE + 2; }
  fit = (): number => fitScale(this.timed(keeper.now), this.room);
  resize(width: number): void { if (width && width !== this.width) { this.width = width; this.lay(); } }
  /** The line goes on so that where one is stays in sight. */
  follow(running = false): void {
    const { roll } = this;
    if (!roll) return;
    const x = xOf(this.layout, this.time) + this.pad;
    if (this.phone) { if (!this.byHand) roll.scrollLeft = x - this.width / 2; } else if (running && !this.alone && (x > roll.scrollLeft + this.width - 60 || x < roll.scrollLeft)) roll.scrollLeft = x - 80;
  }
  /** a finger moves the line itself */
  byHand = false;
  /** `at`: what stays under the pointer, from the left edge of the line; without it, where one is. */
  zoom(to: number, at?: number): void {
    const low = this.phone ? PHONE_LOW : this.fit();
    const left = this.roll?.scrollLeft ?? 0;
    const x = at ?? xOf(this.layout, this.time) - left;
    const time = timeAt(this.layout, left + x - this.pad);
    this.scale = Math.min(MOST, Math.max(low, to));
    this.whole = !this.phone && this.scale <= low * 1.001;
    this.lay();
    this.after(() => { if (this.roll && !this.phone) this.roll.scrollLeft = xOf(this.layout, time) - x; });
  }
  showWhole(): void { this.whole = true; this.lay(); this.after(() => { if (this.roll && !this.phone) this.roll.scrollLeft = 0; }); }
  /** Once the page is drawn. */
  after = (f: () => void) => requestAnimationFrame(f);

  /* The deeds. */
  openShot = (shot: string): void => go(shotPage(shot));
  openShotOf(clip: string): void { const box = this.boxOf(clip); if (box) this.openShot(box.laid.shot.id); }
  /** A shot after the one that is seen now. */
  add({ shot }: Tile): void {
    const box = boxAt(this.layout, this.time);
    const all = this.layout.clips;
    const next = box && all[all.indexOf(box) + 1];
    const at = box && { scene: box.laid.scene, before: next?.scene === box.scene ? next.laid.clip.id : undefined };
    const { cut, id } = putAt(keeper.now, shot.id, at ?? (keeper.now.scenes[0] && { scene: keeper.now.scenes[0].id }));
    this.closeAlone();
    this.change(cut);
    this.select(id);
  }
  remove(id = this.selected): void { if (id) this.change(takeOut(keeper.now, id)); }
  private newScene(next: Cut): void {
    const had = new Set(keeper.now.scenes.map((s) => s.id));
    this.change(next);
    const id = next.scenes.find((s) => !had.has(s.id))?.id;
    if (!id) return;
    this.naming = { id, fresh: true };
    this.tell('film');
    const x = this.layout.scenes.find((s) => s.scene.id === id)!.x;
    this.after(() => { if (this.roll) this.roll.scrollLeft = x + this.pad - (this.phone ? this.width / 3 : 200); });
  }
  addScene = (before?: string) => this.newScene(addScene(keeper.now, NEW_SCENE, before));
  startNaming(id: string): void { if (!this.fixed) { this.naming = { id, fresh: false }; this.tell('film'); } }
  /** Without a name it keeps the one it had. */
  endNaming(name?: string): void {
    const { naming } = this;
    this.naming = undefined;
    if (naming && name?.trim()) {
      const next = renameScene(keeper.now, naming.id, name);
      if (naming.fresh) keeper.amend(next); else keeper.change(next);
    }
    this.lay();
  }
  shut = () => { if (this.menu) { this.menu = undefined; this.tell('film'); } };

  sceneMenu(id: string, x: number, y: number): void {
    if (this.fixed) return;
    const all = keeper.now.scenes;
    const n = all.findIndex((s) => s.id === id);
    this.menu = { x, y, rows: [
      { text: 'Rename', do: () => this.startNaming(id) },
      { text: 'New scene before', do: () => this.addScene(id) },
      { text: 'New scene after', do: () => this.addScene(all[n + 1]?.id) },
      null,
      ...(n > 0 ? [{ text: 'Move earlier', do: () => this.change(sceneNudged(keeper.now, id, -1)) }] : []),
      ...(n < all.length - 1 ? [{ text: 'Move later', do: () => this.change(sceneNudged(keeper.now, id, 1)) }] : []),
      ...(all.length > 1 ? [null] : []),
      { text: all[n].clips.length ? 'Remove with its shots' : 'Remove', do: () => this.change(removeScene(keeper.now, id)) },
    ] };
    this.tell('film');
  }
  shotMenu(id: string, x: number, y: number): void {
    const tile = this.tileOf(id);
    if (!tile) return;
    this.menu = { x, y, rows: [{ text: 'Open the shot', key: 'Enter', do: () => this.openShot(id) }, ...(tile.film && !this.fixed ? [{ text: 'Put in the film', do: () => this.add(tile) }] : [])] };
    this.tell('film');
  }
  clipMenu(id: string, x: number, y: number): void {
    const box = this.boxOf(id);
    if (!box) return;
    const { clip, shot } = box.laid;
    const now = keeper.now;
    const move = (text: string, by: -1 | 1): Row[] => { const next = nudged(now, id, by); return next === now ? [] : [{ text, do: () => this.change(next) }]; };
    const starts = now.scenes.some((s) => s.clips[0]?.id === id);
    const there: Row = { text: 'Open the shot', key: 'Enter', do: () => this.openShot(shot.id) };
    this.selected = id;
    this.menu = { x, y, rows: this.fixed ? [there] : [
      there,
      null,
      ...(starts ? [] : [{ text: 'Start a new scene here', do: () => this.newScene(splitScene(now, id, NEW_SCENE)) }]),
      ...(clip.from !== undefined || clip.to !== undefined ? [{ text: 'Show the whole shot again', do: () => this.change(trimClip(now, id, {})) }] : []),
      ...move('Move earlier', -1), ...move('Move later', 1),
      null,
      { text: 'Take out of the film', key: 'Delete', do: () => this.remove(id) },
    ] };
    this.tell('film');
  }

  /** At a scene: its first clip, or its empty place. An address of the crew's own scene finds the owner's by its name, or by its shots. */
  openAt(id: string): void {
    const crew = this.crew().find((c) => c.id === id);
    const shots = new Set(crew?.shots.map((s) => s.id));
    const { scenes, clips } = this.layout;
    const head = scenes.find((s) => s.scene.id === id) ?? scenes.find((s) => s.scene.name === crew?.name) ?? scenes[clips.find((b) => shots.has(b.laid.shot.id))?.scene ?? -1];
    if (!head) return;
    this.seek(head.start);
    this.after(() => { if (this.roll) this.roll.scrollLeft = head.x - (this.phone ? 0 : 40); });
  }
}
