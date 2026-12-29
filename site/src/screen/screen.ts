/**
 * The picture: one second of one film, or films that play one after the other without a gap. While the hand moves it
 * shows the small frame of that moment at once, and the sharp one as soon as the film has it. Outside no film is sent:
 * there the small frames are all there is.
 */
import type { Media } from '../../shared/types.ts';
import { fileUrl } from '../api.ts';
import { cellOf, faceOf, RANK, sheetOf, wantFace, wantSheet } from './sheets.ts';

/** `to`: Infinity while nobody knows its length */
export interface Part { media: Media; from: number; to: number }
/** `gone`: this film can't be read. */
export interface Told { time: (part: number, second: number) => void; end: () => void; gone?: (media: Media) => void }

const film = () => Object.assign(document.createElement('video'), { preload: 'auto', playsInline: true });
const NEAR = .03;
/** the last frame of a film lies a little before its end */
const TAIL = .05;

export function makeScreen(told: Told, sendsFilms: boolean) {
  const look = film();
  look.muted = true;
  const reel = [film(), film()];
  let canvas: HTMLCanvasElement | undefined;
  let pen: CanvasRenderingContext2D | null = null;
  let top = 0;
  let volume = 1;
  /** what is asked of the sharp picture */
  let want: { media: Media; second: number } | undefined;
  /** what stands there: the film and the number of its small frame */
  let shown = '';
  let now: { media: Media; second: number } | undefined;
  let playing: { parts: Part[]; at: number } | undefined;

  const put = (v: HTMLVideoElement, m: Media) => {
    const url = fileUrl(m.path, m.mtime);
    if (v.dataset.url !== url) { v.dataset.url = url; v.src = url; }
  };
  const holds = (v: HTMLVideoElement, m: Media) => v.dataset.url === fileUrl(m.path, m.mtime);
  /** As large as it goes, whole, on black. */
  const draw = (from: CanvasImageSource, x: number, y: number, w: number, h: number) => {
    if (!canvas || !pen || !w || !h) return;
    const k = Math.min(canvas.width / w, canvas.height / h);
    pen.fillStyle = getComputedStyle(canvas).backgroundColor;
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(from, x, y, w, h, (canvas.width - w * k) / 2, (canvas.height - h * k) / 2, w * k, h * k);
  };
  const sharp = (v: HTMLVideoElement) => draw(v, 0, 0, v.videoWidth, v.videoHeight);
  const clear = () => { pen?.clearRect(0, 0, canvas!.width, canvas!.height); };

  function rough(media: Media, second: number): void {
    const sheet = sheetOf(media);
    if (sheet) {
      const { x, y, w, h } = cellOf(sheet, second);
      const name = `${media.path} ${x} ${y}`;
      if (name === shown && !want) return;
      // The dot at its edge has colour of the next one.
      draw(sheet.picture, x + 1, y + 1, w - 2, h - 2);
      shown = name;
      return;
    }
    wantSheet(media, RANK.hand);
    wantFace(media, RANK.hand);
    const face = faceOf(media);
    if (face) draw(face, 0, 0, face.naturalWidth, face.naturalHeight);
    else if (!shown.startsWith(`${media.path} `)) clear();
    shown = `${media.path} `;
  }

  const target = (m: Media, second: number) => Math.min(second, (m.seconds ?? look.duration) - TAIL || second);
  const seek = () => {
    if (!want || look.seeking) return;
    put(look, want.media);
    look.currentTime = Math.max(0, target(want.media, want.second));
  };
  look.onseeked = () => {
    if (!want) return;
    if (!holds(look, want.media) || Math.abs(look.currentTime - Math.max(0, target(want.media, want.second))) >= NEAR) return seek();
    sharp(look);
    want = undefined;
  };
  look.onloadeddata = seek;
  look.onerror = () => { if (want && holds(look, want.media)) told.gone?.(want.media); };

  /** Nothing where there is no film. */
  function show(next?: { media: Media; second: number }): void {
    now = next;
    if (!next) { want = undefined; shown = ''; clear(); return; }
    rough(next.media, next.second);
    want = sendsFilms ? next : undefined;
    seek();
  }

  const ready = (v: HTMLVideoElement, p: Part, second = p.from) => { put(v, p.media); v.currentTime = second; v.volume = volume; };
  const follow = () => {
    const p = playing?.parts[playing.at + 1];
    if (!p) return;
    const v = reel[top ^ 1];
    v.pause();
    ready(v, p);
  };
  const start = (parts: Part[], at: number, second: number) => {
    stop();
    want = undefined; shown = '';
    playing = { parts, at };
    ready(reel[top], parts[at], second);
    reel[top].play().catch(() => {});
    follow();
    requestAnimationFrame(tick);
  };
  function stop(): void {
    if (!playing) return;
    playing = undefined;
    reel.forEach((v) => v.pause());
  }
  function onward(): void {
    reel[top].pause();
    if (playing!.at + 1 >= playing!.parts.length) { stop(); told.end(); return; }
    playing!.at++;
    top ^= 1;
    reel[top].play().catch(() => {});
    follow();
  }
  function tick(): void {
    if (!playing) return;
    const v = reel[top];
    const p = playing.parts[playing.at];
    // One that can't be read is passed over.
    if (v.error) { told.gone?.(p.media); onward(); }
    else if (v.readyState > 1 && !v.seeking) {
      sharp(v);
      if (v.currentTime >= p.to - NEAR || v.ended) onward();
      else told.time(playing.at, v.currentTime - p.from);
    }
    requestAnimationFrame(tick);
  }

  return {
    show, start, stop,
    get playing() { return !!playing; },
    use(next: HTMLCanvasElement) { canvas = next; pen = next.getContext('2d'); shown = ''; if (now) show(now); },
    /** A sheet came: the picture may be better now. */
    refresh() { if (!playing && now && (want || !sendsFilms)) { shown = ''; rough(now.media, now.second); } },
    loud(next: number) { volume = next; reel.forEach((v) => { v.volume = next; v.muted = !next; }); },
  };
}
export type Screen = ReturnType<typeof makeScreen>;
