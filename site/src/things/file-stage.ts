/**
 * The stage of a file that is opened large. The picture or the film stands in its own player, so here is only what the
 * words in the box are about: the second they are on, and where one draws.
 */
import type { Media } from '../../shared/types.ts';
import { keep, kept } from '../deck/kept.ts';
import { Stage } from '../room/stage.ts';
import type { Playback } from '../shot/playback.ts';

/** The very start of a film is no moment they chose. */
const START = .4;

export class FileStage extends Stage {
  player?: Playback;
  /** the second lies under this name for as long as the words do */
  readonly #name: string;

  /** `box`: the name the words are kept under. `draws`: there is something to draw on. */
  constructor(media: Media, box: string, draws: boolean) {
    super();
    this.media = media;
    this.pen = draws ? 'sheet' : 'none';
    this.#name = `second:${box}`;
    if (kept(box, '')) this.held = kept<number | undefined>(this.#name, undefined);
  }
  override hold(): void {
    if (this.held !== undefined || !this.player) return;
    this.stop();
    if (this.second <= START) return;
    this.held = this.second;
    keep(this.#name, this.held);
    this.tell('thing');
  }
  override letGo(): void {
    keep(this.#name, undefined);
    super.letGo();
  }
  override stop(): void {
    if (!this.player) return;
    this.player.pause();
    this.second = this.player.time();
  }
}
