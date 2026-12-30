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

/** Six figures at most, no idle noughts, and a power of ten for the very large and small: as Python writes a number with `:g`. */
export function general(x: number): string {
  const [mantissa, power] = x.toExponential(5).split('e');
  const tens = Number(power);
  if (tens >= -4 && tens < 6) return String(Number(fixed(x, 5 - tens)));
  return `${Number(mantissa)}e${tens < 0 ? '-' : '+'}${String(Math.abs(tens)).padStart(2, '0')}`;
}
