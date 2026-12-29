/**
 * Options of one shot, each with the four marks. On a wide screen side by side; on a narrow one, one at a time under
 * their small stills (a phone judges a choice that waits on its card in Judge). One word for all, and "Done".
 */
import type { Choice, State } from '../../shared/types.ts';
import { countLine } from '../deck/marks.ts';
import { MarkTiles } from '../deck/MarkTiles.tsx';
import { BetLine } from '../desk/bet/BetLine.tsx';
import type { Index } from '../film-index.ts';
import type { Steering } from '../steering.ts';
import { Link } from '../ui/Link.tsx';
import { OptionView } from './OptionView.tsx';
import { SendBar } from './SendBar.tsx';
import { useCardKeys } from './useCardKeys.ts';
import { choiceCardKey, useChoice } from './useChoice.ts';

interface Props { film: State; index: Index; shot: string; steering: Steering }

interface Judging extends Props { offer: Choice }

function Judge({ film, index, shot, steering, offer }: Judging) {
  const { scene, held, options, wears, at, setAt, sent, waits, mark, done, takeBack, words, pics, setWords, ready } = useChoice(index, shot, offer, steering);
  useCardKeys((grade) => mark(at, grade), (by) => setAt((at + by + options.length) % options.length));

  return (
    <main className="choose">
      <header>
        <h1>{scene.name}: {options.length} to choose from</h1>
        <p>{held.name}<span className="keys-line"> · keys 1 Loved, 2 Liked, 3 Mixed, 4 Refused · ← → which one</span></p>
      </header>
      <BetLine film={film} at={{ shot, ts: offer.ts }} />
      <MarkTiles options={options} wears={wears} at={at} onShow={setAt} />
      <div className={`choose-wall of${options.length}`}>
        {options.map((o, i) => (
          <OptionView key={o.media.path} option={o} on={i === at} wears={wears[i]}
            onSelect={() => setAt(i)} onGrade={(g) => mark(i, g)} />
        ))}
      </div>
      <SendBar of={options.length} words={words} pics={pics} count={countLine(wears)} ready={ready} full={wears.every(Boolean)}
        sent={sent} onUndo={waits ? takeBack : undefined} onWords={setWords} onDone={() => done()} />
      {sent && <Link className="button back" to="/judge">Back to what waits</Link>}
    </main>
  );
}

export function ChoosePage(props: Props) {
  const offer = props.film.choices.find((c) => c.thing === props.shot);
  if (!offer || !props.index.sceneOf(props.shot) || !props.index.shot(props.shot)) {
    return <main className="choose"><p className="nothing-yet">There is nothing to choose here.</p><Link className="button" to="/judge">What waits for you</Link></main>;
  }
  return <Judge key={choiceCardKey(props.shot, offer)} {...props} offer={offer} />;
}
