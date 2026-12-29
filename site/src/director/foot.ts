/** Whether a talk still rests at its newest words. Only a hand that scrolls up lets go of them: pictures that find their size do not. Pure. */
export interface Stand { /** how far it is scrolled */ top: number; /** of all that is in it */ height: number; /** of what one sees of it */ room: number }

/** So many px from the foot are still the foot. */
const NEAR = 60;
export const atFoot = ({ top, height, room }: Stand): boolean => height - top - room < NEAR;

/** `was`: how it stood when it was looked at last. What gets shorter also moves the page up, and that is no hand. */
export function restsAfter(rested: boolean, was: Stand, now: Stand): boolean {
  if (atFoot(now)) return true;
  const up = now.top < was.top + Math.min(0, now.height - was.height) - 1;
  return rested && !up;
}
