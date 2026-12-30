/** The place of the elements: the grid, or the page of the one the address names. */
import { NotThere } from '../film/NotThere.tsx';
import type { ViewProps } from '../film/view.ts';
import { Panel } from '../ui/Panel.tsx';
import { ElementPage } from './ElementPage.tsx';
import { ElementsPage } from './ElementsPage.tsx';

export function ElementsDesk(props: ViewProps) {
  const { index, route } = props;
  if (route.view !== 'element') return <ElementsPage {...props} />;
  const element = index.element(route.id);
  return element ? <ElementPage key={element.id} {...props} element={element} /> : <Panel main icon="shapes" name="Elements" help="Nothing here"><NotThere /></Panel>;
}
