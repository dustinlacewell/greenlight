/** A part of the film by its id: a shot or a scene opens over the page; the whole film and a section are pages. */
import { Link } from '../ui/Link.tsx';
import { useHere } from './here.tsx';
import { Scene } from './Scene.tsx';
import { Shot } from './Shot.tsx';
import type { SmallProps } from './Small.tsx';

export function AnyPart({ id, ...rest }: SmallProps & { id: string }) {
  const { index } = useHere();
  if (index.shot(id)) return <Shot id={id} {...rest} />;
  if (index.scene(id)) return <Scene id={id} {...rest} />;
  return <Link to={index.href(id)} className="thing-line"><b>{rest.says ?? (id === 'film' ? 'The whole film' : index.nameOf(id))}</b></Link>;
}
