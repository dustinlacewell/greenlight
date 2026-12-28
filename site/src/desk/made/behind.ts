/** What stands in a cell of "How it was made": one sentence for each way to look behind a shot. Pure. */
import type { MadeRow } from '../../../server/read/made-list.ts';
import { capital } from '../stranger/strip.ts';

type Watched = NonNullable<MadeRow['watched']>[number];

export const madeLine = ({ makers, seen }: { makers: number; seen: number }): string =>
  makers === 1 ? 'One maker worked on it. See what they tried.'
    : makers ? `${makers} makers worked on it. See what each of them tried.`
      : seen === 1 ? 'You saw one version of it. See what you said to it.' : `You saw ${seen} versions of it. See what you said to each.`;

export const draftsLine = (drafts: number): string => `Watch its ${drafts} drafts one after the other, from the first to the last.`;

export const thoughtsLine = ({ first }: Pick<Watched, 'first'>): string => `The first thing they thought: “${capital(first)}”`;
