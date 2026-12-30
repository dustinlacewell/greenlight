/**
 * The talk with the director of this film. Its regions, from the top: the talk; over its foot the strip of what comes
 * and goes; under it the dock, in which nothing ever moves; on a wide desk, at the right, who and what is at work.
 */
import { useCallback, useEffect, useState } from 'react';
import type { Quote } from '../../shared/reply.ts';
import { keep, kept } from '../deck/kept.ts';
import { production } from '../production.ts';
import type { Route } from '../route.ts';
import { go } from '../route.ts';
import { DIRECTOR, pointIn } from '../director/address.ts';
import { useLineTold, useStanding } from '../toast/use.ts';
import { SideEdge } from '../ui/side/SideEdge.tsx';
import { useNow } from '../ui/useNow.ts';
import { AgentsWindow } from './agents/AgentsWindow.tsx';
import { Dock } from './dock/Dock.tsx';
import { PairKey } from './dock/PairKey.tsx';
import { useModels } from './dock/useModels.ts';
import { Act } from '../console/Act.tsx';
import { openSettings } from '../settings/address.ts';
import { WORK, useWorkSide } from './panel/useWorkSide.ts';
import { Work } from './panel/Work.tsx';
import { WorkKey } from './panel/WorkKey.tsx';
import { Room } from './room/Room.tsx';
import { Strip } from './Strip.tsx';
import { outbox, useOutbox } from '../director/outbox.ts';
import { Questions } from './Questions.tsx';
import { troubleShown } from '../director/rows.ts';
import { TalkList } from './TalkList.tsx';
import { useTalk } from '../director/useTalk.ts';
import { WritingBox } from './WritingBox.tsx';
import '../styles/talk.css';

const NotHere = ({ why }: { why: string }) => (
  <main className="dt-director-page not-here"><div className="dt-talk-empty"><h1>The director is not here</h1><p>{why}</p></div></main>
);

/** what the message they write replies to; it stays until it is sent */
const QUOTE = 'director.quote';

function OpenTalk({ route }: { route: Pick<Route, 'query'> }) {
  const { said, steps, earlier, standing, lost, refused, deeds } = useTalk();
  const sending = useOutbox().filter((o) => !said.some((s) => s.id === o.id));
  const now = useNow();
  const { models, choose } = useModels(standing, deeds.chooseModel);
  const [place, setPlace] = useState<Element | null>(null);
  const [foot, setFoot] = useState({ away: false, go: () => { /* the talk tells the way */ } });
  const onAway = useCallback((away: boolean, toFoot: () => void) => setFoot({ away, go: toFoot }), []);
  const [stopping, setStopping] = useState(false);
  useEffect(() => { if (standing?.state !== 'working') setStopping(false); }, [standing?.state]);
  const from = pointIn(route.query);
  const [quote, setQuote] = useState(() => kept<Quote | undefined>(QUOTE, undefined));
  const reply = useCallback((next?: Quote) => { keep(QUOTE, next); setQuote(next); }, []);
  // Taken into the writing box once: the address does not point at it again after it was sent.
  useEffect(() => { if (from) go(DIRECTOR, true); }, []);
  // A message named in the address.
  const named = location.hash.slice(1);
  const trouble = standing && !refused ? troubleShown(standing) : undefined;
  const quietly = (job: Promise<void>) => void job.catch(() => { /* the toast says that the site is away */ });
  const working = standing?.state === 'working';
  const side = useWorkSide();
  const work = { standing, now, onStop: (id: string) => quietly(deeds.stopOne(id)) };
  useLineTold('talk', lost);
  useStanding('director', trouble && { words: trouble.words, kind: 'wrong', act: working ? undefined : { name: 'Retry', do: () => quietly(deeds.again()) } });
  if (refused) return <NotHere why={`${refused[0].toUpperCase()}${refused.slice(1)}.`} />;
  return (
    <main className={`dt-director-page${side.open ? ' has-side' : ''}`}>
      <TalkList named={named} onNamed={() => go(DIRECTOR, true)} said={said} steps={steps} earlier={earlier} standing={standing} lost={lost} sending={sending} onOlder={deeds.older} onReply={reply} onAgain={(one) => void deeds.send(one)} onDrop={(one) => outbox.drop(one.id)} onAway={onAway} />
      <div className="dt-foot">
      <Strip onPlace={setPlace}>
        <Questions asked={standing?.asked ?? []} onAnswer={deeds.answer} />
      </Strip>
      <Dock away={foot.away} onNewest={foot.go} stops={working && !lost} stopping={stopping} onStop={() => { setStopping(true); quietly(deeds.stop()); }}
        pair={standing?.outside ? <Act className="dt-pair-key" title="Switch account" onClick={() => openSettings('accounts')}><b>{standing.outside.name}</b></Act> : <PairKey of={models} told={standing?.size} disabled={lost} onChoose={choose} />}
        gauges={!standing?.outside && <Room size={standing?.size} now={now} working={working} lost={lost} onWindow={deeds.compactAt} onCompact={deeds.compact} />}
        work={<WorkKey {...work} side={side} />}
        writing={<WritingBox from={from} quote={quote} strip={place} onUnquote={() => reply()} onSend={(one) => { outbox.add(one); void deeds.send(one); }} />} />
      </div>
      {side.open && <aside className="dt-work-side" aria-label="At work" data-help="Everything at work"><Work {...work} /></aside>}
      {side.open && <SideEdge side={WORK} />}
      <AgentsWindow onStop={work.onStop} />
    </main>
  );
}

export const TalkPage = ({ route }: { route: Pick<Route, 'query'> }) =>
  production.readonly ? <NotHere why="This site was started for reading only." /> : <OpenTalk route={route} />;
