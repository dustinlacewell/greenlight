/** Taps the server's own list does not show yet. Pure. */
export interface Tap { on: boolean; /** when the server took it */ taken?: number }

/** Longer than this no list lags behind: then the server is right, whatever it says. */
const LAG = 10_000;

/** What is left of them once a new list has come. An older list, asked for before the tap, changes nothing. */
export const settledBy = (taps: ReadonlyMap<string, Tap>, isOn: (path: string) => boolean, now: number): Map<string, Tap> =>
  new Map([...taps].filter(([path, tap]) => tap.taken === undefined || (isOn(path) !== tap.on && now - tap.taken < LAG)));
