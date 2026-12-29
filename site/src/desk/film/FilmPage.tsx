/** The film, put together by its owner; a shot of it; and the pages that belong to a shot, each of them whole. */
import type { Shot } from '../../../shared/types.ts';
import { FilmEditor } from '../../editor/FilmEditor.tsx';
import { NotThere } from '../../film/NotThere.tsx';
import type { ViewProps } from '../../film/view.ts';
import type { Route } from '../../route.ts';
import { Compare } from '../../shot/Compare.tsx';
import { ShotPage } from '../../shot/page/ShotPage.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { MadeDesk } from '../made/MadeDesk.tsx';
import { PlayMade } from '../play/PlayMade.tsx';
import { StrangerPage } from '../stranger/StrangerPage.tsx';

type At = Pick<Route, 'view' | 'query'>;
/** What is told of a shot in its address, beside what stands on its screen. */
const BESIDE = ['made', 'play', 'stranger'];
/** The page of a shot itself fills the desk, as the page of the film does. */
export const isShotPage = ({ view, query }: At): boolean => view === 'shot' && !BESIDE.some((k) => query.has(k));

const SideBySide = ({ shot, ...props }: ViewProps & { shot: Shot }) => (
  <Panel main icon="film" className="stand" name="Side by side" help="Versions side by side. Choose one."><Compare {...props} shot={shot} /></Panel>
);

function OfAShot(props: ViewProps) {
  const { film, index, route } = props;
  const shot = index.shot(route.id);
  if (!shot) return <Panel main icon="film" name="The film" help="Nothing is at this address."><NotThere /></Panel>;
  if (route.view === 'compare') return <SideBySide {...props} shot={shot} />;
  if (route.query.has('play')) return <PlayMade key={shot.id} shot={shot} film={film} />;
  if (route.query.has('stranger')) return <StrangerPage key={shot.id} shot={shot} asked={route.query.get('stranger')} />;
  if (route.query.has('made')) return <MadeDesk key={shot.id} shot={shot} film={film} />;
  return <ShotPage key={shot.id} {...props} shot={shot} />;
}

export const FilmPage = (props: ViewProps) =>
  (['shot', 'compare'].includes(props.route.view) ? <OfAShot {...props} /> : <FilmEditor film={props.film} scene={props.route.view === 'scene' ? props.route.id : undefined} />);
