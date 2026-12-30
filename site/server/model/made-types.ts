/** What /api/studio/made/<shot> gives: how one shot was made. Every line is a quote. Paths are from the film's folder. */
import type { Grade } from '../../../core/formats/verdicts.ts';

/** A piece of a picture, in the picture's own dots: one still cut out of a sheet. */
export interface MadeCell { x: number; y: number; w: number; h: number; of: { w: number; h: number } }
/** `rough`: the sheet is not cut yet, the whole of it stands for the still; ask again in a moment. */
export interface MadePic { path: string; mtime: number; cell?: MadeCell; film?: boolean; sound?: boolean; rough?: boolean }
/** A place in a talk. */
export interface MadeTalkAt { path: string; hour?: string }
export interface MadeCause { who: 'you' | 'crew'; hour?: string; words: string; pic?: MadePic; talk?: MadeTalkAt }

export interface MadeSaid { hour: string; points: string[]; yours: string[]; talk: MadeTalkAt }
export interface MadeStep { before: { hour: string; pics: MadePic[] }; said: MadeSaid; after?: { hour: string; pics: MadePic[] } }
export interface MadeFrame { pic: MadePic; hour: string; on?: boolean; talkAfter?: MadeTalkAt }
/** One line of work toward the thing: its drafts by the clock, and the last objection with what came of it. */
export interface MadeStrand { id: string; name: string; sub?: string; strip: MadeFrame[]; step?: MadeStep; talk?: MadeTalkAt }

export type MadeItem =
  | { kind: 'pics'; hour: string; pics: MadePic[] }
  | { kind: 'said'; hour: string; words: string; talk: MadeTalkAt };
export interface MadeLane extends MadeStrand { items: MadeItem[] }

export interface MadeFilm { n: number; name: string; pic: MadePic; kept?: boolean }

export interface MadeWork {
  id: string;
  title: string;
  cause?: MadeCause;
  lanes?: { hour?: string; lanes: MadeLane[] };
  films?: MadeFilm[];
  choice?: { hour?: string; words: string };
  until?: string;
}

/** A version of a shot that was shown to the patron or marked by them: what is there even where nothing else is. */
export interface MadeVersion { pic: MadePic; hour: string; mark?: Grade; words?: string }
export interface MadeVersions { steps: MadeVersion[]; strip: MadeFrame[] }

/** `versions` only where there is no work to show. */
export interface Made { shot: string; name: string; works: MadeWork[]; versions?: MadeVersions; rough?: boolean }
