/** What the panel shows, fetched while it stands: in the slab at its key, or in the side of the talk. */
import type { Standing } from '../../../shared/director.ts';
import { useNames } from '../../departments/useNames.ts';
import { live, nowWords } from '../../director/rows.ts';
import { agentWindow } from '../agents/address.ts';
import { useAtWork } from './useAtWork.ts';
import { WorkPanel } from './WorkPanel.tsx';

export interface WorkProps { standing?: Standing; now: number; onStop: (id: string) => void }
/** `onAway`: the window of the agents opens over it */
export function Work({ standing, now, onStop, onAway }: WorkProps & { onAway?: () => void }) {
  const at = useAtWork(true, (standing?.atWork ?? []).map((t) => t.id).join(' '));
  const names = useNames(true);
  return <WorkPanel doing={standing ? live(nowWords(standing)) : ''} works={standing?.state === 'working'} since={standing?.since} at={at} names={names} now={now} onStop={onStop} onAgent={(id) => { onAway?.(); agentWindow.open(id); }} />;
}
