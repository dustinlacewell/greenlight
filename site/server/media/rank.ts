/** How a program that works on pictures stands beside the crew's renders, which fill the processor all day. */
import { constants, setPriority } from 'node:os';

/**
 * `waited`: a person looks at an empty frame until it is done. The others stand level with the renders: below them, on a
 * full processor, one picture took 97 s instead of 2, and none was ready when somebody came.
 */
export function rank(pid: number | undefined, waited: boolean): void {
  if (pid) try { setPriority(pid, waited ? constants.priority.PRIORITY_ABOVE_NORMAL : constants.priority.PRIORITY_NORMAL); } catch { /* gone already */ }
}
