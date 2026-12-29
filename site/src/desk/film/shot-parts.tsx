/**
 * The named parts of a shot's page, one below another, in one table. Another part is another row: its name, the
 * sentence for "?", when it is there, and what it holds.
 */
import type { ReactNode } from 'react';
import { planned } from '../../../shared/length.ts';
import type { Media, Scene, Shot } from '../../../shared/types.ts';
import type { IconName } from '../../deck/icons.tsx';
import type { Mark, ViewProps } from '../../film/FilmView.tsx';
import { BroughtRows } from '../../refs/Brought.tsx';
import { GreenLight } from '../../shot/GreenLight.tsx';
import { Player } from '../../shot/Player.tsx';
import { Versions } from '../../shot/Versions.tsx';
import { hours, when } from '../../ui/format.ts';
import { Folded } from '../../ui/Folded.tsx';
import { Markdown } from '../../ui/Markdown.tsx';
import { FilmBar } from '../judge/OneFilm.tsx';
import { subjectOfFile } from '../judge/subject.ts';
import { UndoLine } from '../judge/UndoLine.tsx';

export interface ShotContext extends ViewProps {
  shot: Shot;
  scene: Scene;
  media?: Media;
  /** the second a link asked for: the film stands there and waits */
  at?: number;
  choose: (path: string) => void;
  /** the card this very file waits on, where it waits */
  card?: string;
  mark?: Mark;
  onMark: (m?: Mark) => void;
}

export interface ShotPart {
  id: string;
  name: string;
  icon: IconName;
  help: string;
  /** what stands beside its name */
  count?: (c: ShotContext) => ReactNode;
  /** what acts on this part alone, at the right end of its head */
  actions?: (c: ShotContext) => ReactNode;
  there: (c: ShotContext) => boolean;
  Body: (c: ShotContext) => ReactNode;
}

const asksForLight = (shot: Shot) => shot.state === 'planned' || shot.state === 'concept';

export const SHOT_PARTS: ShotPart[] = [
  {
    id: 'watch', name: 'Watch', icon: 'play', help: 'The film of this shot. Click the picture to hang a note on a spot.',
    count: ({ media }) => media && (media.shownAt ? `shown to you ${when(media.shownAt)}` : `made ${when(media.mtime)}${media.grade ? '' : ', not shown to you'}`),
    there: () => true,
    Body: ({ film, index, shot, scene, media, mark, onMark, at }) => (media
      ? <Player key={`${media.path}:${at ?? ''}`} media={media} notes={index.talk(shot.id).filter((e) => e.note)}
        mark={mark} onMark={onMark} start={at} still />
      : <div className="stage empty-stage"><p>No film yet.</p><p>It is planned for {scene.name}{shot.seconds > 0 && `, ${planned(shot)} long`}.</p></div>),
  },
  {
    id: 'mark', name: 'Your mark', icon: 'check', help: 'Say what this version is: a mark, words if you like, then Send.',
    there: ({ shot, media }) => !!media || asksForLight(shot),
    Body: ({ index, shot, media, mark, onMark, card, steering }) => (
      <>
        {asksForLight(shot) && <GreenLight shot={shot} steering={steering} />}
        <UndoLine index={index} steering={steering} stay />
        {media && <FilmBar key={media.path} subject={{ ...subjectOfFile(media.path, index), card: card ?? `again:${media.path}` }} mark={mark}
          steering={steering} onSent={() => {}} onTimed={() => onMark(undefined)} />}
      </>
    ),
  },
  {
    id: 'versions', name: 'All versions', icon: 'tree', help: 'Every version that was made. Click one to watch it.',
    there: ({ media }) => !!media,
    Body: ({ shot, media, seen, choose }) => (
      <Versions shot={shot.id} media={shot.media} chosen={media!.path} pick={shot.pick} since={seen.sinceOpen} onChoose={choose} />
    ),
  },
  {
    id: 'references', name: 'What you showed us', icon: 'made', help: 'Pictures and links you brought for this shot.',
    there: () => true,
    Body: ({ film, index, shot, steering }) => <BroughtRows film={film} index={index} thing={shot.id} steering={steering} to={`/words/showed?to=${shot.id}`} />,
  },
  {
    id: 'crew', name: 'What the crew wrote', icon: 'words', help: 'The crew\'s own pages about this shot.',
    there: ({ shot }) => shot.pages.length > 0,
    Body: ({ shot }) => shot.pages.map((p) => <Folded key={p.path} title={p.title} peek={p.text}><Markdown text={hours(p.text)} /></Folded>),
  },
];
