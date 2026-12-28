import { useState } from 'react';
import { headLength, planned } from '../../shared/length.ts';
import type { Shot } from '../../shared/types.ts';
import type { Mark, ViewProps } from '../film/FilmView.tsx';
import { base, hours, when } from '../ui/format.ts';
import { Folded } from '../ui/Folded.tsx';
import { GREEN_WORDS } from '../ui/green.ts';
import { Link } from '../ui/Link.tsx';
import { Markdown } from '../ui/Markdown.tsx';
import { titleOf } from '../ui/title.ts';
import { titleAt } from './at.ts';
import { stateWords } from '../ui/words.ts';
import { GreenLight } from './GreenLight.tsx';
import { MoveScene } from './MoveScene.tsx';
import { NextUpButton } from './NextUpButton.tsx';
import { Player } from './Player.tsx';
import { Brought } from '../refs/Brought.tsx';
import { ChangeShot } from './ChangeShot.tsx';
import { useShotView } from './useShotView.ts';
import { VerdictBar } from './VerdictBar.tsx';
import { Versions } from './Versions.tsx';

type Props = ViewProps & { shot: Shot; mark?: Mark; onMark: (m?: Mark) => void };

export function ShotPage({ film, index, route, seen, steering, shot, mark, onMark }: Props) {
  const { scene, offer, media, choose } = useShotView(film, index, route, shot, onMark);
  const long = headLength(shot, media);
  const [changing, setChanging] = useState(false);
  return (
    <div className="page shot-page">
      <header className={`head s-${shot.state}`}>
        <h1>{shot.name}</h1>
        <p className="meta">
          <Link to={`/scene/${encodeURIComponent(scene.id)}`}>{scene.name}</Link>{long && <span>{long}</span>}<span className="state">{stateWords(shot.state)}</span>
          {shot.green && <span className="you-said">You said: {GREEN_WORDS[shot.green]}</span>}
        </p>
        <div className="acts">
          {offer && <Link className="button to-choose" to={`/choose/${encodeURIComponent(shot.id)}`}>{offer.options.length} to choose from</Link>}
          <NextUpButton id={shot.id} film={film} steering={steering} />
          {film.editable && <button aria-pressed={changing} className={changing ? 'on' : ''} onClick={() => setChanging(!changing)}>Change it</button>}
        </div>
      </header>
      {shot.state !== 'dropped' && (changing || shot.moved) && <MoveScene film={film} index={index} shot={shot} steering={steering} />}
      {shot.line && <p className="line-of-shot">{shot.line}</p>}
      {changing && <ChangeShot shot={shot} scene={scene} steering={steering} onDone={() => setChanging(false)} />}
      {(shot.state === 'planned' || shot.state === 'concept') && <GreenLight shot={shot} steering={steering} />}
      {media ? (
        <>
          <Player key={media.path} media={media} notes={index.talk(shot.id).filter((e) => e.note)}
            mark={mark} onMark={onMark} />
          <p className="caption">
            <b>{titleOf(media.path, index)}</b><span>{media.shownAt ? `shown to you ${when(media.shownAt)}` : `made ${when(media.mtime)}`}</span>
          </p>
          <VerdictBar key={`v:${media.path}`} file={media.path} kind={scene.domain} grade={media.grade} steering={steering}
            title={titleAt(`${shot.name}: ${base(media.path)}`, mark, media.path)} about={shot.id}
            second={mark?.file === media.path ? mark.second : undefined} onGiven={() => { if (mark?.typed) onMark(undefined); }} />
          <Versions shot={shot.id} media={shot.media} chosen={media.path} pick={shot.pick} since={seen.sinceOpen} onChoose={choose} />
        </>
      ) : (
        <div className="stage empty-stage"><p>No picture yet.</p><p>It is planned for {scene.name}{shot.seconds > 0 && `, ${planned(shot)} long`}.</p></div>
      )}
      {shot.pages.length > 0 && (
        <Folded title="What the crew wrote about this shot">
          {shot.pages.map((p) => <Folded key={p.path} title={p.title} peek={p.text}><Markdown text={hours(p.text)} /></Folded>)}
        </Folded>
      )}
      <Brought film={film} index={index} thing={shot.id} steering={steering} />
    </div>
  );
}
