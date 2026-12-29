/**
 * Where a choice is made: "The crew has made its bet." before, and after it one quiet line with what the bet was.
 * Where the crew does not bet, there is no line and nothing is asked for.
 */
import { useEffect, useState } from 'react';
import type { OpenBet } from '../../../server/model/bets.ts';
import type { State } from '../../../shared/types.ts';
import { production } from '../../production.ts';
import { Link } from '../../ui/Link.tsx';
import { putAway, shut, wait, waited } from './kept.ts';
import { betKey, betName, linesFor, OUTCOMES, toWaitFor } from './say.ts';
import { useBets } from './useBets.ts';
import './bet.css';

interface Props { film: State; at?: { shot: string; ts: number } }

export const BetLine = (props: Props) => (production.bets ? <Lines {...props} /> : null);

function Lines({ film, at }: Props) {
  const { bets } = useBets(film);
  const [, redraw] = useState(0);
  useEffect(() => { if (bets) wait(toWaitFor(bets, film.choices)); }, [bets, film]);
  if (!bets) return null;
  const { sealed, here, opened } = linesFor(bets, at, waited, shut);
  if (!opened && !sealed && !here) return null;

  const line = (bet: OpenBet, named: boolean, close?: () => void) => (
    <p className="bet-line" role="status">
      <span>
        {named && <b>{bet.name}. </b>}The crew bet on {betName(bet)}. <b>{OUTCOMES[bet.outcome]}.</b>
      </span>
      <Link to="/words/eye">Do they know your eye?</Link>
      {close && <button type="button" aria-label="Close this line" onClick={close}>×</button>}
    </p>
  );

  return (
    <div className="bet-lines">
      {opened && line(opened, true, () => { putAway(betKey(opened)); redraw((n) => n + 1); })}
      {here && line(here, false)}
      {sealed && <p className="bet-line sealed">The crew has made its bet.</p>}
    </div>
  );
}
