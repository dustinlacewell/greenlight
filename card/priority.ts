/**
 * Who holds the line must not starve: a program that runs below normal priority is lifted to normal while its turn lasts. Otherwise a
 * full machine lets it sit on the card for minutes with nothing drawn. Only on Windows: elsewhere nobody may lift a program.
 */
import { constants, getPriority, setPriority } from 'node:os';

const { PRIORITY_NORMAL: NORMAL } = constants.priority;
const now = (process: number): number | undefined => { try { return getPriority(process); } catch { return undefined; } };
const put = (process: number, priority: number): boolean => { try { setPriority(process, priority); return true; } catch { return false; } };

export class Lifts {
  #before = new Map<number, number>();

  /** Called again and again: many programs step back by themselves once they are loaded. Who is no longer named gets the old one back, unless it has chosen another since. */
  keep(programs: number[]): void {
    if (process.platform !== 'win32') return;
    for (const [program, before] of this.#before) if (!programs.includes(program)) { this.#before.delete(program); if (now(program) === NORMAL) put(program, before); }
    for (const program of programs) {
      const priority = now(program);
      if (priority !== undefined && priority > NORMAL && put(program, NORMAL)) this.#before.set(program, priority);
    }
  }
}
export const liftMyself = (): void => { if (process.platform === 'win32' && (now(0) ?? 0) > NORMAL) put(0, NORMAL); };
