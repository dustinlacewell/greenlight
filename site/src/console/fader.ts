/** The sums of a fader: where the hand is, and what that says. Pure. */
export interface Track { left: number; width: number }
const within = (v: number, most: number) => Math.min(most, Math.max(0, v));

/** `x` on the page as a value from 0 to `most`; the middle of the knob is where the hand is. */
export const valueAt = (x: number, { left, width }: Track, most: number, knob: number): number => {
  const room = width - knob;
  return room > 0 ? within(((x - left - knob / 2) / room) * most, most) : 0;
};
export const shareOf = (value: number, most: number): number => (most > 0 ? within(value / most, 1) : 0);

/** What a key does to it; nothing for one that is not its own. */
export function stepped(key: string, value: number, most: number, step: number): number | undefined {
  const to: Record<string, number> = { ArrowRight: value + step, ArrowUp: value + step, ArrowLeft: value - step, ArrowDown: value - step, PageUp: value + 10 * step, PageDown: value - 10 * step, Home: 0, End: most };
  return key in to ? within(to[key], most) : undefined;
}
