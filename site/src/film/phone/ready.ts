/** What a new shot is offered with, so that adding one takes taps and no typing. Pure. */
import type { Scene } from '../../../shared/types.ts';

/** A few lengths, and the time still empty where it is another. */
export function readyLengths(empty: number): number[] {
  const lengths = [15, 30, 60, 90];
  return empty > 0 && !lengths.includes(empty) ? [...lengths, empty] : lengths;
}

/** "Opening, shot 4": the scene and the next number that no shot has. */
export function readyName(scene: Scene, taken: string[]): string {
  const bare = scene.name.replace(/^The /, '');
  const have = new Set(taken.map((n) => n.toLowerCase()));
  const name = (n: number) => `${bare[0]?.toUpperCase() ?? ''}${bare.slice(1)}, shot ${n}`;
  let n = scene.shots.length + 1;
  while (have.has(name(n).toLowerCase())) n++;
  return name(n);
}
