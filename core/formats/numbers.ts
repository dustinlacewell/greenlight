/** Numbers as they are written in sentences. Pure. */

/** `digits` decimals. A number that lies exactly half way goes to the even one, where `toFixed` goes up. */
export function fixed(x: number, digits: number): string {
  const up = x.toFixed(digits);
  const beyond = x.toFixed(100).split('.')[1]?.slice(digits) ?? '';
  const last = Number(up.at(-1));
  return /^50*$/.test(beyond) && last % 2 ? up.slice(0, -1) + (last - 1) : up;
}
/** The nearest whole number; from half way, the even one. */
export const rounded = (x: number): number => Number(fixed(x, 0));

/** With its sign, also the plus. */
export const signed = (x: number, digits: number): string => (x < 0 || Object.is(x, -0) ? '-' : '+') + fixed(Math.abs(x), digits);

/** Three figures at most, no idle noughts. */
export const figures = (x: number): string => String(Number(fixed(x, Math.max(0, 2 - Math.floor(Math.log10(x))))));
