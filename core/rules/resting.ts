/** How long the graphics card lies idle so that the person at the screen has some of it. Plain sums; what is seen and heard is handed in. All times in seconds. */

/** Without a touch for so long, nobody is there. */
export const QUIET = 600;
/** A quiet moment in a film is still a film. */
export const STILL_A_FILM = 60;
/** Degrees: from here the card gets its rest, whoever is there. */
export const HOT = 80;
export const COOL_FOR = 120;
/** Of the loudspeaker, 0 to 1. */
export const LOUD = 1e-4;
/** Of rest in one go. */
export const LONGEST = 1;
/** Of work before we rest at all: shorter sleeps are not kept by the system. */
export const WORTH_A_REST = 0.012;
/** Per cent. */
export const MOST = 80;

/** So many seconds of rest for each second of work. */
export function restForEach(perCent: number): number {
  const part = Math.min(MOST, Math.max(0, perCent)) / 100;
  return part / (1 - part);
}

/** Seconds to lie idle after so many seconds of work. */
export function restAfter(worked: number, perCent: number): number {
  return Math.min(LONGEST, worked * restForEach(perCent));
}

/** `untouched`: seconds since the last touch. `loudness`: 0 to 1. `heat`: degrees. */
export interface Senses { untouched: number; loudness: number; heat: number }
/** When something was last heard, and until when the card must cool. */
export interface Heard { heard: number; hotUntil: number }
export const NOTHING_HEARD: Heard = { heard: -Infinity, hotUntil: -Infinity };

/** Is somebody at the computer? Only when we KNOW that nobody is there, and the card is cool, the answer is no. What could not be sensed is NaN: somebody is there. */
export function somebody(before: Heard, senses: Senses | undefined, now: number): { there: boolean; heard: Heard } {
  if (!senses || !(senses.untouched >= QUIET) || Number.isNaN(senses.loudness)) return { there: true, heard: before };
  const heard = {
    heard: senses.loudness > LOUD ? now : before.heard,
    hotUntil: senses.heat >= HOT ? now + COOL_FOR : before.hotUntil,
  };
  return { there: Number.isNaN(senses.heat) || now - heard.heard < STILL_A_FILM || now < heard.hotUntil, heard };
}
