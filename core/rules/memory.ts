/** How the memory of the graphics card is shared by programs that stay loaded beside the line. Plain sums, no files. */

/**
 * May a program have so many bytes, all in all?
 *
 * `wants`, `had`: all it would have with this, and what it has already. `others`: what all the others have.
 * `soft`: so much for all together. `hard`: so far ONE program at a time may go, or two half loaded ones would wait for each other
 * for ever. `takeTheReserve`: true when that one is us; only asked when the reserve is enough, or a large program that
 * waits anyway would shut out every small one.
 */
export function mayHave(wants: number, had: number, others: number, soft: number, hard: number, takeTheReserve: () => boolean): boolean {
  if (wants <= had || !others || others + wants <= soft) return true;
  return others + wants <= hard && takeTheReserve();
}

export const needsTheReserve = (has: number, others: number, soft: number): boolean => others + has > soft;
