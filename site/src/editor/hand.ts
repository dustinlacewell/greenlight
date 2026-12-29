/**
 * The hand on the page: moving over the line and over a shot shows what is there; a press on the line goes there; a clip,
 * a scene or a shot is lifted and put down; an edge of a clip is pulled; twice on a shot opens its page. On a phone a long
 * press lifts, and moving the line moves the film. Two fingers make the line larger or smaller.
 */
import { takeOut, trimClip, type Cut } from '../../shared/cut.ts';
import { dropped, edgeMoved, sameOrder, without, type Held } from './drop.ts';
import { EDGE, type Editor } from './editor.ts';
import type { Layout } from './layout.ts';
import { timeAt } from './layout.ts';
import { faceUrl } from '../screen/sheets.ts';
import type { Tile } from './tiles.ts';

const LONG_PRESS = 280;
const MOVED = 5;
const RESTS = 160;
/** near the end of the line it goes on by itself, so many dots each time */
const END = 50;
const PACE = 14;
/** the first bit of a card is its start */
const START = .03;

interface Press { x: number; y: number; touch: boolean; el: HTMLElement; last: PointerEvent }
interface Carry extends Press { held: Held; wait?: number; on?: boolean; box?: HTMLElement; lying?: Layout; next?: Cut; tile?: Tile }
interface Pull extends Press { id: string; side: 'from' | 'to'; was: { from: number; to: number; whole: number }; scale: number; next?: Cut }
type Doing = ({ kind: 'carry' } & Carry) | ({ kind: 'pull' } & Pull) | ({ kind: 'scrub' } & Press) | ({ kind: 'map' } & Press);

export function takeHands(editor: Editor, root: HTMLElement): () => void {
  const part = (name: string) => root.querySelector<HTMLElement>(name)!;
  const [roll, lane, line, lib] = ['.ed-roll', '.ed-lane', '.ed-line', '.ed-lib'].map(part);
  let doing: Doing | undefined;
  /** a shot with nothing filmed, under a finger: a tap opens its page */
  let bare: string | undefined;
  let rest = 0;
  const over = (el: HTMLElement, { clientX: x, clientY: y }: PointerEvent, more = 0) => {
    const r = el.getBoundingClientRect();
    return x >= r.left - more && x <= r.right + more && y >= r.top - more && y <= r.bottom + more;
  };
  const laneX = (e: PointerEvent) => e.clientX - lane.getBoundingClientRect().left - editor.pad;
  const near = (e: Event, what: string) => (e.target as Element).closest?.<HTMLElement>(what) ?? undefined;
  const mark = (name: string, on: boolean) => document.body.classList.toggle(name, on);

  /* What is under the pointer. */
  const cardAt = (e: PointerEvent): { tile: Tile; share: number; picture: boolean } | undefined => {
    const el = near(e, '.ed-card');
    const tile = el && editor.tileOf(el.dataset.shot!);
    if (!tile?.film) return undefined;
    const r = el!.querySelector('i')!.getBoundingClientRect();
    return { tile, share: Math.max(0, Math.min(.999, (e.clientX - r.left) / r.width)), picture: e.clientY < r.bottom };
  };
  const hover = (e: PointerEvent) => {
    if (doing || e.pointerType !== 'mouse' || !root.contains(e.target as Node)) return;
    const card = cardAt(e);
    if (card) return editor.hover({ tile: card.tile, second: card.share * (card.tile.film!.seconds ?? 0) });
    const onLine = near(e, '.ed-roll') && !near(e, '.ed-scene') && editor.layout.seconds > 0;
    editor.hover(onLine ? { time: timeAt(editor.layout, Math.max(0, Math.min(editor.layout.width, laneX(e)))) } : undefined);
  };

  /* Lifting and carrying. */
  function lift(d: Carry): void {
    clearTimeout(d.wait);
    d.on = true;
    editor.stop();
    editor.hover();
    if (d.touch) navigator.vibrate?.(8);
    mark('ed-carrying', true);
    editor.gliding = true;
    const film = editor.boxOf(d.held.kind === 'clip' ? d.held.id : undefined)?.laid.film ?? d.tile?.film;
    if (d.held.kind !== 'scene') {
      d.box = Object.assign(document.createElement('div'), { className: 'ed-lifted' });
      if (film) d.box.style.backgroundImage = `url("${faceUrl(film)}")`;
      document.body.append(d.box);
    }
    d.lying = editor.layOut(without(editor.cut, d.held));
    carry(d, d.last);
  }
  function carry(d: Carry, e: PointerEvent): void {
    d.last = e;
    if (d.box) d.box.style.transform = `translate(${e.clientX - 75}px, ${e.clientY - (d.touch ? 84 : 32)}px)`;
    const scene = d.held.kind === 'scene';
    const inLine = over(line, e, scene ? 60 : 34);
    line.classList.toggle('over', inLine && !scene);
    lib.classList.toggle('over', leaves(d, inLine));
    const put = inLine ? dropped(editor.cut, d.held, d.lying!, laneX(e)) : undefined;
    if (d.next === put?.cut || (d.next && put && sameOrder(d.next, put.cut))) return;
    d.next = put?.cut;
    editor.view = put?.cut;
    editor.held = put?.id ?? (d.held.kind === 'shot' ? undefined : d.held.id);
    editor.lay();
  }
  /** a clip that is put down among the shots below goes out of the film */
  const leaves = (d: Carry, inLine = over(line, d.last, 34)) => d.held.kind === 'clip' && !inLine && over(lib, d.last);
  function putDown(d: Carry, keep: boolean): void {
    const id = editor.held;
    [editor.view, editor.held] = [undefined, undefined];
    if (keep && d.next && !sameOrder(d.next, editor.cut)) {
      if (d.held.kind === 'shot') editor.closeAlone();
      editor.change(d.next);
      const box = d.held.kind === 'shot' ? editor.boxOf(id) : undefined;
      if (box && !editor.phone) editor.seek(box.laid.start);
      if (d.held.kind !== 'scene') editor.select(id);
    } else if (keep && d.held.kind === 'clip' && leaves(d)) editor.change(takeOut(editor.cut, d.held.id));
    else { editor.lay(); editor.look(); }
  }

  /* Pulling an edge. */
  function pull(d: Pull, e: PointerEvent): void {
    const at = edgeMoved(d.was, d.side, (e.clientX - d.x) / d.scale);
    d.next = trimClip(editor.cut, d.id, at);
    editor.view = d.next;
    editor.trimmed = { id: d.id, second: d.side === 'from' ? at.from ?? 0 : (at.to ?? d.was.whole) - .05 };
    editor.lay();
    editor.look();
  }
  function letGo(d: Pull, keep: boolean): void {
    [editor.view, editor.trimmed] = [undefined, undefined];
    if (keep && d.next) editor.change(d.next); else { editor.lay(); editor.look(); }
  }

  const scrub = (e: PointerEvent) => {
    if (editor.playing || editor.alone) editor.seek(timeAt(editor.layout, laneX(e)));
    editor.over = undefined;
    editor.time = timeAt(editor.layout, laneX(e));
    editor.look();
  };
  const toMap = (d: Press, e: PointerEvent) => {
    const r = d.el.getBoundingClientRect();
    roll.scrollLeft = ((e.clientX - r.left) / r.width) * lane.offsetWidth - roll.clientWidth / 2;
  };

  /** A finger beside an open menu puts it away, and does nothing to what lies there. */
  const swallowTap = () => {
    const tap = new AbortController();
    addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true, signal: tap.signal });
    setTimeout(() => tap.abort(), 600);
  };

  /* Down, move, up. */
  function down(e: PointerEvent): void {
    const onlyShuts = editor.menu && !near(e, '.ed-menu') && e.pointerType !== 'mouse';
    if (!near(e, '.ed-menu')) editor.shut();
    if (onlyShuts) return swallowTap();
    if (e.button || !root.contains(e.target as Node) || near(e, 'button, input, select, label, a')) return;
    const press = { x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse', last: e };
    const edge = !press.touch && !editor.fixed ? near(e, 'u') : undefined;
    const [clip, scene, card] = ['.ed-clip', '.ed-scene', '.ed-card'].map((s) => near(e, s));
    if (edge && clip) {
      const { laid, width } = editor.boxOf(clip.dataset.id)!;
      if (!laid.seconds || !laid.film?.seconds) return;
      doing = { kind: 'pull', ...press, el: clip, id: laid.clip.id, side: edge.dataset.side as 'from' | 'to',
        was: { from: laid.from, to: laid.from + laid.seconds, whole: laid.film.seconds }, scale: width / laid.seconds };
      editor.stop();
      editor.closeAlone();
      editor.hover();
      editor.select(laid.clip.id);
      mark('ed-pulling', true);
    } else if (clip) doing = { kind: 'carry', ...press, el: clip, held: { kind: 'clip', id: clip.dataset.id! } };
    else if (scene) doing = { kind: 'carry', ...press, el: scene, held: { kind: 'scene', id: scene.dataset.id! } };
    else if (card) {
      const tile = editor.tileOf(card.dataset.shot!);
      if (tile?.film) doing = { kind: 'carry', ...press, el: card, tile, held: { kind: 'shot', id: tile.shot.id } };
      else if (tile && press.touch) bare = tile.shot.id;
    } else if (near(e, '.ed-map')) { doing = { kind: 'map', ...press, el: near(e, '.ed-map')! }; toMap(doing, e); }
    else if (near(e, '.ed-roll') && !press.touch) { doing = { kind: 'scrub', ...press, el: roll }; scrub(e); }
    if (doing?.kind === 'carry') { const d = doing; if (d.touch && !editor.fixed) d.wait = window.setTimeout(() => doing === d && lift(d), LONG_PRESS); }
    else if (doing) e.preventDefault();
  }
  function move(e: PointerEvent): void {
    const d = doing;
    if (!d) return hover(e);
    d.last = e;
    if (d.kind === 'pull') pull(d, e);
    else if (d.kind === 'scrub') scrub(e);
    else if (d.kind === 'map') toMap(d, e);
    else if (d.on) carry(d, e);
    else if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > MOVED) { if (d.touch || editor.fixed) finish(false); else lift(d); }
  }
  /** Gives what was in the hand. */
  function finish(keep: boolean): Doing | undefined {
    const d = doing;
    doing = undefined;
    if (!d) return undefined;
    mark('ed-carrying', false);
    mark('ed-pulling', false);
    [line, lib].forEach((el) => el.classList.remove('over'));
    if (d.kind === 'pull') letGo(d, keep);
    if (d.kind !== 'carry') return d;
    clearTimeout(d.wait);
    d.box?.remove();
    if (d.on) {
      putDown(d, keep);
      setTimeout(() => { editor.gliding = false; editor.tell('film'); }, 220);
    }
    return d;
  }
  function up(e: PointerEvent): void {
    const d = finish(true);
    if (bare) editor.openShot(bare);
    bare = undefined;
    if (d?.kind === 'carry' && !d.on) press(d, e);
  }
  /** Down and up at one place. */
  function press(d: Carry, e: PointerEvent): void {
    if (d.held.kind === 'clip') {
      const { id } = d.held;
      if (editor.phone || (d.touch && editor.selected === id)) return editor.clipMenu(id, e.clientX, e.clientY);
      editor.select(id);
      editor.seek(timeAt(editor.layout, laneX(e)));
    } else if (d.held.kind === 'scene') {
      const { id } = d.held;
      editor.seek(editor.layout.scenes.find((s) => s.scene.id === id)!.start);
    } else {
      const at = cardAt(e);
      const from = at && at.picture && !d.touch && at.share > START ? Math.min(.99, at.share) * (at.tile.film!.seconds ?? 0) : 0;
      editor.openAlone(d.tile!, from);
    }
  }

  /* The line itself. */
  const wheel = (e: WheelEvent) => {
    if (editor.phone) return;
    const zooms = e.ctrlKey || e.metaKey;
    if (!zooms && roll.scrollWidth <= roll.clientWidth + 2) return;
    e.preventDefault();
    if (zooms) editor.zoom(editor.scale * Math.exp(-e.deltaY * .0022), e.clientX - roll.getBoundingClientRect().left - EDGE / 2);
    else roll.scrollLeft += e.deltaX || e.deltaY;
  };
  const rests = () => { clearTimeout(rest); rest = window.setTimeout(() => { editor.byHand = false; }, RESTS); };
  const scrolled = () => {
    if (!editor.phone || !editor.byHand) return;
    rests();
    editor.time = timeAt(editor.layout, roll.scrollLeft);
    editor.look();
  };
  /** how far two fingers are apart */
  let apart = 0;
  const gap = ([a, b]: TouchList) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  const pinched = (e: TouchEvent) => {
    if (e.touches.length !== 2 || !apart) return;
    e.preventDefault();
    const now = gap(e.touches);
    const middle = (e.touches[0].clientX + e.touches[1].clientX) / 2 - roll.getBoundingClientRect().left - EDGE / 2;
    editor.zoom(editor.scale * (now / apart), editor.phone ? undefined : middle);
    apart = now;
  };
  const touched = (e: TouchEvent) => {
    if (e.touches.length === 2) { finish(false); apart = gap(e.touches); }
    if (!editor.phone) return;
    clearTimeout(rest);
    // One finger moves the time; two change only how large the line is, and the time stays under the playhead.
    editor.byHand = e.touches.length === 1;
    editor.stop();
    editor.closeAlone();
  };
  const lifted = (e: TouchEvent) => { apart = 0; if (editor.phone && e.touches.length) editor.byHand = true; rests(); };
  const still = (e: TouchEvent) => { if (doing?.kind === 'carry' && doing.on) e.preventDefault(); };
  const goesOn = setInterval(() => {
    if (doing?.kind !== 'carry' || !doing.on || editor.phone) return;
    const { last } = doing;
    const r = roll.getBoundingClientRect();
    const by = last.clientX < r.left + END ? -PACE : last.clientX > r.right - END ? PACE : 0;
    if (by && over(line, last, 30)) { roll.scrollLeft += by; carry(doing, last); }
  }, 16);

  const menu = (e: MouseEvent) => {
    const [scene, clip, card] = ['.ed-scene', '.ed-clip', '.ed-card'].map((s) => near(e, s));
    if (!root.contains(e.target as Node) || (!scene && !clip && !card && !doing)) return;
    e.preventDefault();
    if (doing || (e as PointerEvent).pointerType === 'touch') return;
    editor.hover();
    if (scene) editor.sceneMenu(scene.dataset.id!, e.clientX, e.clientY);
    else if (clip) editor.clipMenu(clip.dataset.id!, e.clientX, e.clientY);
    else editor.shotMenu(card!.dataset.shot!, e.clientX, e.clientY);
  };
  const twice = (e: MouseEvent) => {
    const [scene, clip, card] = ['.ed-scene', '.ed-clip', '.ed-card'].map((s) => near(e, s));
    if (!root.contains(e.target as Node) || near(e, 'button, input')) return;
    if (near(e, '.ed-map')) editor.showWhole();
    else if (scene) editor.startNaming(scene.dataset.id!);
    else if (clip) editor.openShotOf(clip.dataset.id!);
    else if (card) editor.openShot(card.dataset.shot!);
  };
  const leave = () => { if (!doing) editor.hover(); };
  const away = () => { editor.shut(); };
  const hidden = () => { if (document.hidden) editor.stop(); };
  const drops = () => { bare = undefined; finish(false); };

  const off = new AbortController();
  const { signal } = off;
  addEventListener('pointerdown', down, { signal });
  addEventListener('pointermove', move, { signal });
  addEventListener('pointerup', up, { signal });
  addEventListener('pointercancel', drops, { signal });
  addEventListener('touchmove', still, { signal, passive: false });
  addEventListener('contextmenu', menu, { signal });
  addEventListener('dblclick', twice, { signal });
  addEventListener('blur', away, { signal });
  document.addEventListener('visibilitychange', hidden, { signal });
  document.documentElement.addEventListener('pointerleave', leave, { signal });
  roll.addEventListener('wheel', wheel, { signal, passive: false });
  roll.addEventListener('scroll', scrolled, { signal });
  roll.addEventListener('touchstart', touched, { signal, passive: true });
  roll.addEventListener('touchmove', pinched, { signal, passive: false });
  roll.addEventListener('touchend', lifted, { signal, passive: true });
  editor.letGo = () => !!finish(false);
  return () => { finish(false); editor.letGo = undefined; clearInterval(goesOn); clearTimeout(rest); off.abort(); };
}
