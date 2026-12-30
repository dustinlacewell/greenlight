/**
 * What stands on the large picture of a shot's page: which thing, at which second, whether it runs, and the second that is
 * held for the words. At home our own screen draws it; from outside it is YouTube's player, which is asked for its second
 * while it runs. The page is told on two channels: `thing` when what is shown changed, `run` also at each step of the time.
 */
import type { Media } from '../../shared/types.ts';
import { offScreen, onScreen } from '../shot/on-screen.ts';
import type { Playback } from '../shot/playback.ts';
import { makeScreen } from '../screen/screen.ts';
import { showingNow } from '../shot/away.ts';

type Channel = 'thing' | 'run';
/** a film at its very start: no moment that was chosen */
const START = .05;
const NEAR_END = .1;
/** how often YouTube is asked for its second */
const ASK_MS = 100;
/** a film that is opened stands at a frame that shows something of it: so far into it */
const RESTS = .3;
let quiet = false;

export class Stage {
  media?: Media;
  second = 0;
  playing = false;
  /** where the mouse is on the strip, while the film stands */
  over?: number;
  /** what the words will be about */
  held?: number;
  drawing = false;
  /** where the pen draws: on the picture where it stands, or on a screen of its own; 'none' where there is nothing to draw on */
  pen: 'stage' | 'sheet' | 'none' = 'stage';
  /** it can't be read */
  gone = false;
  readonly screen = makeScreen({
    time: (_, second) => { this.second = second; this.tell('run'); },
    end: () => { this.second = this.length; this.playing = false; this.tell('thing'); },
    gone: (media) => { if (media.path === this.media?.path) { this.gone = true; this.tell('thing'); } },
  }, true);
  #away?: Playback;
  #asking = 0;
  #seconds = 0;
  /** nobody has moved it yet since it was opened */
  #rests = false;
  /** what the player is to do once it is there */
  #due?: { second: number; play: boolean };
  #version = { thing: 0, run: 0 };
  #listeners = { thing: new Set<() => void>(), run: new Set<() => void>() };

  constructor() { this.screen.loud(quiet ? 0 : 1); }

  on = (channel: Channel, f: () => void) => { this.#listeners[channel].add(f); return () => { this.#listeners[channel].delete(f); }; };
  version = (channel: Channel) => this.#version[channel];
  /** What changes the thing changes the time too. */
  protected tell(channel: Channel): void {
    for (const c of channel === 'thing' ? (['thing', 'run'] as const) : (['run'] as const)) { this.#version[c]++; for (const f of this.#listeners[c]) f(); }
  }

  get quiet() { return quiet; }
  get isFilm() { return this.media?.kind === 'video'; }
  get length() { return this.media?.seconds ?? this.#seconds; }
  /** There is something to press play on. */
  get plays() { return this.isFilm && !this.gone && (this.#here || !!this.#away); }
  /** It is a film of ours, which our own screen draws. */
  get #here() { return !!this.media && showingNow(this.media).how === 'file'; }
  /** What the server says of a film that the list of the shot does not have. */
  knows(seconds: number): void {
    if (seconds === this.#seconds) return;
    this.#seconds = seconds;
    if (this.#rests) this.rest(this.media!); else this.tell('thing');
  }

  show(media: Media, second = 0, play = false): void {
    this.stop();
    if (this.media) offScreen(this.media.path);
    if (media.path !== this.media?.path) { this.gone = false; this.#seconds = 0; this.held = undefined; this.drawing = false; }
    this.media = media;
    this.over = undefined;
    this.#away = undefined;
    if (this.isFilm) onScreen(media.path, this.#playback);
    this.#due = { second, play };
    this.seek(second, play);
  }
  /** Opened, and nobody asked for a second of it. YouTube's player begins with a picture of its own. */
  rest(media: Media): void {
    this.show(media, media.kind === 'video' && showingNow(media).how === 'file' ? (media.seconds ?? this.#seconds) * RESTS : 0);
    this.#rests = !this.length;
  }
  /** Nothing stands there: what is asked has no picture. */
  clear(): void {
    if (!this.media) return;
    this.stop();
    offScreen(this.media.path);
    this.media = this.over = this.held = this.#away = this.#due = undefined;
    this.drawing = this.gone = false;
    this.second = 0;
    this.tell('thing');
  }
  /** The same file, made anew or better known. */
  renew(media: Media): void {
    const was = this.media;
    if (!was || was.path !== media.path || (was.mtime === media.mtime && was.seconds === media.seconds)) return;
    this.media = media;
    if (was.mtime !== media.mtime && !this.playing) { this.gone = false; this.seek(this.second, false); } else this.tell('thing');
  }
  /** `play`: go on from there. */
  seek(second: number, play = this.playing): void {
    if (!this.media) return;
    this.#rests = false;
    this.second = this.isFilm ? Math.max(0, this.length ? Math.min(this.length - START, second) : second) : 0;
    if (this.drawing) this.held = this.second;
    this.over = undefined;
    if (!this.isFilm) this.screen.stop();
    else if (this.#here) { if (play && !this.gone) this.#run(); else { this.screen.stop(); this.playing = false; this.screen.show({ media: this.media, second: this.second }); } }
    else if (this.#away) { this.#away.seek(this.second); if (play) this.#away.play(); else this.#away.pause(); this.playing = play; this.#ask(); }
    else this.#due = { second: this.second, play };
    this.tell('thing');
  }
  #run(): void {
    this.screen.start([{ media: this.media!, from: 0, to: this.length || Infinity }], 0, this.second);
    this.playing = true;
  }
  play(): void {
    if (!this.plays || this.drawing) return;
    if (this.playing) return this.stop();
    this.held = undefined;
    this.seek(this.length && this.second >= this.length - NEAR_END ? 0 : this.second, true);
  }
  stop(): void {
    if (!this.playing) return;
    if (this.#here) { this.screen.stop(); this.screen.show({ media: this.media!, second: this.second }); } else this.#away?.pause();
    this.playing = false;
    this.tell('thing');
  }
  /** Undefined: the mouse has left, and the film stands where it stood. */
  skim(second?: number): void {
    if (this.playing || !this.isFilm || second === this.over) return;
    this.over = second;
    if (this.#here) this.screen.show({ media: this.media!, second: second ?? this.second });
    this.tell('run');
  }
  mute(): void {
    quiet = !quiet;
    this.screen.loud(quiet ? 0 : 1);
    this.#away?.sound(!quiet);
    this.tell('thing');
  }

  /** The words that come now are about this second. The start of a film is none, unless one draws on it. */
  hold(): void {
    if (!this.isFilm || this.held !== undefined) return;
    this.stop();
    if (this.second < START && !this.drawing) return;
    this.held = this.second;
    this.tell('thing');
  }
  /** The words are about the whole of it, and what was drawn is put away. */
  letGo(): void {
    if (this.held === undefined && !this.drawing) return;
    this.held = undefined;
    this.drawing = false;
    this.tell('thing');
  }
  draw(): void {
    this.stop();
    this.drawing = true;
    this.held = this.isFilm ? this.second : undefined;
    this.tell('thing');
  }

  /** YouTube's player is there, or is gone. */
  take = (playback?: Playback): void => {
    this.#away = playback;
    if (!playback) { clearTimeout(this.#asking); return; }
    playback.sound(!quiet);
    const due = this.#due;
    this.#due = undefined;
    if (!this.length) this.#seconds = playback.duration();
    if (due && (due.play || due.second > 0)) this.seek(due.second, due.play);
  };
  /** Its own buttons were pressed. */
  changed = (): void => {
    const film = this.#away;
    if (!film || this.playing === !film.paused()) return;
    this.playing = !film.paused();
    if (this.playing) this.held = undefined;
    this.tell('thing');
    this.#ask();
  };
  #ask(): void {
    clearTimeout(this.#asking);
    const film = this.#away;
    if (!film || !this.playing) return;
    this.#asking = window.setTimeout(() => {
      this.second = film.time();
      if (film.ended()) { this.playing = false; this.tell('thing'); } else this.tell('run');
      this.#ask();
    }, ASK_MS);
  }

  /** What an answer in the talk asks: at which second it stands (shot/on-screen.ts). */
  readonly #playback: Playback = {
    time: () => this.second, duration: () => this.length, ended: () => !this.playing && this.second >= this.length, paused: () => !this.playing,
    seek: (second) => this.seek(second), play: () => { if (!this.playing) this.play(); }, pause: () => this.stop(), sound: () => {}, slack: .12,
  };
  leave(): void {
    this.stop();
    clearTimeout(this.#asking);
    if (this.media) offScreen(this.media.path);
  }
}
