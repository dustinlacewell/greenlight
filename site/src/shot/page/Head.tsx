/** At the top of the talk: the scene, the shot, its line; and what waits for the owner's word: a choice, or whether it is to be made. */
import { useState } from 'react';
import type { Scene, Shot, State } from '../../../shared/types.ts';
import type { Index } from '../../film-index.ts';
import { production } from '../../production.ts';
import type { Steering } from '../../steering.ts';
import { Link } from '../../ui/Link.tsx';
import { GreenLight } from '../GreenLight.tsx';
import { Changes, type Changing } from './Changes.tsx';
import { More } from './More.tsx';
import type { Shelf } from './shelf.ts';

interface Props { film: State; index: Index; shot: Shot; scene: Scene; shelf: Shelf; file?: string; steering: Steering }

const LONG = 220;

function LineOf({ line }: { line: string }) {
  const [whole, setWhole] = useState(false);
  const long = line.length > LONG;
  return <><p className={long && !whole ? 'long' : ''}>{line}</p>{long && <button className="sp-more" onClick={() => setWhole(!whole)}>{whole ? 'Less' : 'More'}</button>}</>;
}

export function Head({ film, index, shot, scene, shelf, file, steering }: Props) {
  const [changing, setChanging] = useState<Changing>();
  // Only a choice that still waits is offered.
  const offer = film.waiting.some((w) => w.type === 'choice' && w.thing === shot.id) ? film.choices.find((c) => c.thing === shot.id) : undefined;
  const asksForLight = shot.state === 'planned' || shot.state === 'concept';
  return (
    <>
      <header>
        <Link className="sp-up" to={`/scene/${encodeURIComponent(scene.id)}`}>{scene.name}</Link>
        <div className="sp-name"><h1>{shot.name}</h1><More film={film} shot={shot} shelf={shelf} file={file} steering={steering} onChange={setChanging} /></div>
        {shot.line && <LineOf line={shot.line} />}
        {changing && <Changes what={changing} film={film} index={index} shot={shot} scene={scene} steering={steering} onDone={() => setChanging(undefined)} />}
      </header>
      {!production.readonly && (offer || asksForLight) && (
        <div className="sp-asks">
          {offer && <Link className="sp-pick" to={`/choose/${encodeURIComponent(shot.id)}`}>Pick among {offer.options.length}</Link>}
          {asksForLight && <GreenLight shot={shot} steering={steering} bare={!!file} />}
        </div>
      )}
    </>
  );
}
