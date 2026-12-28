/** A shot's "Made how": the way there above, and what is picked from it below. One work at a time. */
import { useEffect, useMemo, useState } from 'react';
import type { Made, MadeWork } from '../../../server/model/made-types.ts';
import type { Shot, State } from '../../../shared/types.ts';
import { go } from '../../route.ts';
import { Panel } from '../../ui/Panel.tsx';
import { useStudio } from '../studio/useStudio.ts';
import { Lanes } from './Lanes.tsx';
import { openSource, type OpenSource } from './openSource.ts';
import { firstPick, strandsOf } from './pick.ts';
import { ShotTabs } from './ShotTabs.tsx';
import { Step, Strip } from './Step.tsx';
import { firstPair, VersionPair, VersionRows } from './Versions.tsx';

function Below({ work, pick, onOpen }: { work: MadeWork; pick: string; onOpen: OpenSource }) {
  const strand = strandsOf(work).find((s) => s.id === pick);
  if (!strand) return null;
  return (
    <Panel className="made-low" icon="made" name={strand.name} count={strand.sub} actions={<Strip strand={strand} onOpen={onOpen} />}
      help="One line of work: its drafts by the clock, what was said against it, and what came of that.">
      <Step strand={strand} onOpen={onOpen} />
    </Panel>
  );
}

export function MadeDesk({ shot, film }: { shot: Shot; film: State }) {
  // Where a sheet was not cut yet, it is asked again in a moment.
  const [again, setAgain] = useState(0);
  const stamp = useMemo(() => [film, again], [film, again]);
  const { data, failed } = useStudio<Made>(`/api/studio/made/${encodeURIComponent(shot.id)}`, stamp);
  useEffect(() => {
    if (!data?.rough) return;
    const clock = setTimeout(() => setAgain((n) => n + 1), 6000);
    return () => clearTimeout(clock);
  }, [data]);
  const [workId, setWork] = useState<string>();
  const [picked, setPicked] = useState<{ work: string; pick: string }>();
  const work = data?.works.find((w) => w.id === workId) ?? data?.works[0];
  const pick = work && (picked?.work === work.id ? picked.pick : firstPick(work));
  const onPick = (p: string) => work && setPicked({ work: work.id, pick: p });
  const [pair, setPair] = useState<number>();
  const versions = data?.shot === shot.id ? data.versions : undefined;
  const at = versions && Math.min(pair ?? firstPair(versions.steps), versions.steps.length - 1);
  // Nothing at all to tell: the address leads to the shot itself.
  const nothing = data?.shot === shot.id && !data.works.length && !data.versions;
  useEffect(() => { if (nothing) go(`/shot/${encodeURIComponent(shot.id)}`, true); }, [nothing, shot.id]);
  return (
    <div className={`made${work || versions ? '' : ' is-bare'}`}>
      <Panel main icon="made" className="made-path" name={work?.title ?? shot.name} count={<ShotTabs id={shot.id} made />}
        help="How this shot was made, left to right by the clock. Click a picture or a few words to see where they come from."
        actions={data && data.works.length > 1 ? (
          <span className="made-works">
            {data.works.map((w) => <button key={w.id} aria-pressed={w === work} className={w === work ? 'on' : ''} onClick={() => setWork(w.id)}>{w.title}</button>)}
          </span>
        ) : undefined}>
        {!data ? <p className="nothing-yet">{failed ?? 'Reading how it was made…'}</p>
          : !work ? (versions && <VersionRows versions={versions} at={at!} onPick={setPair} onOpen={openSource} />)
            : <Lanes key={work.id} work={work} pick={pick} onPick={onPick} onOpen={openSource} />}
      </Panel>
      {work && pick && <Below work={work} pick={pick} onOpen={openSource} />}
      {!work && versions && <VersionPair versions={versions} at={at!} onOpen={openSource} />}
    </div>
  );
}
