/**
 * The talk with the director of this film. Its regions, from the top: the talk; over its foot the strip of what comes
 * and goes; under it the dock, in which nothing ever moves.
 */
import { useCallback, useEffect, useState } from 'react';
import type { Trouble } from '../../shared/director.ts';
import { Key } from '../console/Key.tsx';
import type { Quote } from '../../shared/reply.ts';
import { keep, kept } from '../deck/kept.ts';
import { production } from '../production.ts';
import type { Route } from '../route.ts';
import { go } from '../route.ts';
import { DIRECTOR, pointIn } from '../director/address.ts';
import { useNow } from '../ui/useNow.ts';
import { Dock } from './dock/Dock.tsx';
import { PairKey } from './dock/PairKey.tsx';
import { useModels } from './dock/useModels.ts';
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

function TroubleLine({ of, onAgain }: { of: Trouble; onAgain?: () => void }) {
  return <div className="dt-trouble" role="alert"><p>{of.words}</p>{onAgain && <Key onClick={onAgain}>Try again</Key>}</div>;
}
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
  // A message named in the address, from a notice perhaps.
  const named = location.hash.slice(1);
  if (refused) return <NotHere why={`${refused[0].toUpperCase()}${refused.slice(1)}.`} />;
  const trouble = standing && troubleShown(standing);
  const quietly = (job: Promise<void>) => void job.catch(() => { /* the line above says that the site is away */ });
  const working = standing?.state === 'working';
  return (
    <main className="dt-director-page">
      <TalkList named={named} onNamed={() => go(DIRECTOR, true)} said={said} steps={steps} earlier={earlier} standing={standing} lost={lost} sending={sending} onOlder={deeds.older} onReply={reply} onAgain={(one) => void deeds.send(one)} onDrop={(one) => outbox.drop(one.id)} onAway={onAway} />
      <div className="dt-foot">
      <Strip onPlace={setPlace}>
        {lost && <div className="dt-trouble" role="status"><p>The site does not answer. Trying again</p></div>}
        {standing && trouble && <TroubleLine of={trouble} onAgain={working ? undefined : () => quietly(deeds.again())} />}
        <Questions asked={standing?.asked ?? []} onAnswer={deeds.answer} />
      </Strip>
      <Dock away={foot.away} onNewest={foot.go} stops={working && !lost} stopping={stopping} onStop={() => { setStopping(true); quietly(deeds.stop()); }}
        pair={<PairKey of={models} told={standing?.size} disabled={lost} onChoose={choose} />}
        gauges={<Room size={standing?.size} now={now} working={working} lost={lost} onWindow={deeds.compactAt} onCompact={deeds.compact} />}
        work={<WorkKey standing={standing} now={now} onStop={(id) => quietly(deeds.stopOne(id))} />}
        writing={<WritingBox from={from} quote={quote} strip={place} onUnquote={() => reply()} onSend={(one) => { outbox.add(one); void deeds.send(one); }} />} />
      </div>
    </main>
  );
}

export const TalkPage = ({ route }: { route: Pick<Route, 'query'> }) =>
  production.readonly ? <NotHere why="This site was started for reading only." /> : <OpenTalk route={route} />;
