/** How brightly each of `many` lamps in a row burns when `used` of a hundred is used, 0 to 1: the last one by how far it is into it. Pure. */
export const litOf = (used: number, many: number): number[] =>
  Array.from({ length: many }, (_, i) => Math.round(Math.min(1, Math.max(0, (Math.min(100, Math.max(0, used)) / 100) * many - i)) * 100) / 100);
