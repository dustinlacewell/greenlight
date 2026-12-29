/** What was put up on the shots of an effort, with all that was said beneath. */
import type { EffortRow } from '../../shared/effort.ts';
import type { Thread } from '../../shared/threads.ts';
import { ThreadList } from '../threads/ThreadList.tsx';
import { threadsIn } from '../threads/useThreads.ts';
import { useHere } from '../things/here.tsx';
import type { TabProps } from './EffortPage.tsx';

export function usePosts(row: Pick<EffortRow, 'thing' | 'shots'>): Thread[] {
  const { film, index } = useHere();
  const ids = new Set([...row.shots, ...(row.thing && row.thing !== 'film' ? [...(index.within(row.thing) ?? [])] : [])]);
  return threadsIn(film).filter((t) => t.links.some((l) => ids.has(l)));
}

export const PostsTab = ({ row }: TabProps) => <ThreadList threads={usePosts(row)} about={row.thing ?? ''} empty="Nothing has been put up on this yet." />;
