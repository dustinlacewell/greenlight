/** One showing: its films side by side with the two marks, their words, and how the bet did. */
import { useState } from 'react';
import type { OpenBet } from '../../../server/model/bets.ts';
import { AnyFile } from '../../things/AnyFile.tsx';
import { SayOn } from '../../things/SayOn.tsx';
import { when } from '../../ui/format.ts';
import { cutWords } from '../play/cut-words.ts';
import { Ring, Tick } from './Marks.tsx';
import { OUTCOMES } from './say.ts';

/** So many signs stand whole beside the films. */
const WHOLE = 220;

function Words({ words }: { words: string }) {
  const [all, setAll] = useState(false);
  const long = words.length > WHOLE;
  return (
    <p className="bet-words">
      <q>{long && !all ? cutWords(words, WHOLE) : words}</q>
      {long && <button type="button" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Less' : 'All of it'}</button>}
    </p>
  );
}

export function BetRow({ bet }: { bet: OpenBet }) {
  return (
    <li className="bet-row">
      <header>
        <h3>{bet.name}</h3>
        <time>{when(bet.ts)}</time>
        {bet.words && <Words words={bet.words} />}
        <SayOn thing={bet.shot} called={`The bet on ${bet.name}`} />
      </header>
      <ul className="bet-films" style={{ '--films': Math.min(Math.max(bet.options.length, 3), 4) } as React.CSSProperties}>
        {bet.options.map((o) => (
          <li key={o.n} className={o.chosen ? 'chosen' : undefined}>
            <div className="bet-still">
              <AnyFile file={o.file} v={o.v} as="still" says={o.name} />
              <span className="bet-marks">{o.chosen && <Tick />}{o.n === bet.bet && <Ring />}</span>
            </div>
            <p>
              {o.name}
              <span className="bet-said">{o.chosen ? '. You chose it' : ''}{o.n === bet.bet ? '. The crew bet on it' : ''}</span>
            </p>
          </li>
        ))}
      </ul>
      <p className={`bet-end ${bet.outcome}`}>{OUTCOMES[bet.outcome]}</p>
    </li>
  );
}
