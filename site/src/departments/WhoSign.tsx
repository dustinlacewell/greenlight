/** What stands before a department's name in a list of who works: its own face, else the sign of its trade, else two letters. */
import { Icon } from '../deck/icons.tsx';
import type { Who } from '../talk/panel/work.ts';
import { DeptFace } from './DeptFace.tsx';
import { useFace } from './useNames.ts';

export function WhoSign({ who, size }: { who: Pick<Who, 'id' | 'sign' | 'letters'>; size: number }) {
  const face = useFace(who.id);
  if (face) return <DeptFace face={face} className="is-sign" />;
  return who.sign ? <Icon name={who.sign} size={size} /> : <>{who.letters}</>;
}
