/** For a command that waits and looks again and again. It counts the seconds it paused, for the clock may stand still. */
import type { World } from './command.ts';

export function stopwatch({ pause }: Pick<World, 'pause'>, wait: number, every: number) {
  let passed = 0;
  return {
    passed: (): number => passed,
    isOver: (): boolean => passed >= wait,
    async rest(): Promise<void> {
      const seconds = Math.min(every, Math.max(.05, wait - passed));
      await pause(seconds);
      passed += seconds;
    },
  };
}
