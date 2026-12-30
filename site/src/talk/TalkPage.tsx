/**
 * The talk with the director of this film. Its regions, from the top: the talk; what went wrong; the question that waits;
 * the one line of what the director does now; the writing box at the foot.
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
import { NowLine } from './NowLine.tsx';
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
  return (
    <main className="dt-director-page">
      <TalkList named={named} onNamed={() => go(DIRECTOR, true)} said={said} steps={steps} earlier={earlier} standing={standing} lost={lost} sending={sending} onOlder={deeds.older} onReply={reply} onAgain={(one) => void deeds.send(one)} onDrop={(one) => outbox.drop(one.id)} />
      <div className="dt-talk-dock">
        {standing && trouble && <TroubleLine of={trouble} onAgain={standing.state === 'working' ? undefined : () => quietly(deeds.again())} />}
        <Questions asked={standing?.asked ?? []} onAnswer={deeds.answer} />
        <NowLine standing={standing} lost={lost} onStop={() => quietly(deeds.stop())} onStopOne={(id) => quietly(deeds.stopOne(id))} onWindow={deeds.compactAt} onCompact={deeds.compact} />
        <WritingBox from={from} quote={quote} onUnquote={() => reply()} onSend={(one) => { outbox.add(one); void deeds.send(one); }} />
      </div>
    </main>
  );
}

export const TalkPage = ({ route }: { route: Pick<Route, 'query'> }) =>
  production.readonly ? <NotHere why="This site was started for reading only." /> : <OpenTalk route={route} />;
