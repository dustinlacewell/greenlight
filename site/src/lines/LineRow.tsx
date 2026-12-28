/** One thing that happened: who, when, the sentence, its pictures, their mark on it, and a way to say something about it. */
import { useState } from 'react';
import type { Line } from '../../shared/effort.ts';
import { pictureOf } from '../../shared/marked.ts';
import { Answered } from '../desk/Answered.tsx';
import { SayOn } from '../things/SayOn.tsx';
import { useHere } from '../things/here.tsx';
import { OpenLink } from '../things/OpenLink.tsx';
import { fileThing } from '../things/thing.ts';
import { hours, when } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { Mark } from '../ui/Mark.tsx';
import { Thumb } from '../ui/Thumb.tsx';
import { SentPictures } from '../pictures/SentPictures.tsx';
import { effortAt } from '../now/address.ts';
import { STATE } from '../now/words.ts';
import { Plate } from './Plate.tsx';
import { foundWords, platesOf, wordsOf } from './plates.ts';

/** `thing`: where a word about it goes. */
interface Props { line: Line; thing: string; playing?: string; onPlay: (key: string) => void }

const LONG = 420;

export function LineRow({ line, thing, playing, onPlay }: Props) {
  const { film, index } = useHere();
  const [whole, setWhole] = useState(false);
  const { shown, more, wide } = platesOf(line);
  const words = hours(wordsOf(line) ?? '');
  const long = words.length > LONG;
  const said = line.what === 'said' ? line.entry : undefined;
  const marked = pictureOf(said?.note?.marked);
  const grade = line.entry?.grade;
  const one = line.files.length === 1 ? line.files[0].path : undefined;
  return (
    <article className={`line-row is-${line.what}`}>
      <header>
        <b>{line.who ?? foundWords(line)}</b>
        <time>{when(line.ts, !line.entry || line.entry.when.length !== 10)}</time>
      </header>
      {line.state && <p className="line-state">{line.state === 'you' ? 'Asked for your word' : `Now: ${STATE[line.state]}`}</p>}
      {grade && line.what === 'said' && <Mark grade={grade} />}
      {words && <p className="line-words">{long && !whole ? `${words.slice(0, LONG).replace(/\s+\S*$/, '')} …` : words}</p>}
      {long && <button type="button" className="line-more" aria-expanded={whole} onClick={() => setWhole(!whole)}>{whole ? 'Fold' : 'Read all'}</button>}
      {marked && <OpenLink thing={fileThing(marked, { name: 'What you marked' })} className="plate marked"><Thumb path={marked} width={720} /></OpenLink>}
      <SentPictures of={said?.pictures} />
      {shown.length > 0 && !marked && (
        <div className={`plates wide-${wide}`}>
          {shown.map((f) => <Plate key={f.path} shot={f} width={wide === 1 ? 960 : 480} plays={playing === `${line.key}|${f.path}`} onPlay={() => onPlay(`${line.key}|${f.path}`)} />)}
        </div>
      )}
      {more > 0 && line.effort && <Link to={effortAt(line.effort, 'media')} className="line-more">{more} more in Media</Link>}
      {grade && line.what !== 'said' && <p className="line-yours">You said <Mark grade={grade} /></p>}
      {said ? <Answered e={said} film={film} index={index} /> : <SayOn thing={thing} file={one} files={line.files.length > 1 ? line.files.map((f) => f.path) : undefined} called={one ? undefined : calledOf(line)} />}
    </article>
  );
}

/** What a word on a line without one picture of its own names: the first words of the line. */
function calledOf(line: Line): string {
  const words = (line.what === 'found' ? foundWords(line) : line.words)?.replace(/\s+/g, ' ').trim() ?? '';
  return words.length > 60 ? `${words.slice(0, 60).replace(/\s+\S*$/, '')} …` : words;
}
