/** What you showed us: every picture and link they brought, newest first, and the form to bring another. */
import type { ViewProps } from '../../film/FilmView.tsx';
import { RefList } from '../../refs/RefList.tsx';
import { usePhone } from '../../ui/useNarrow.ts';
import { Panel } from '../../ui/Panel.tsx';
import { WithForm } from './WithForm.tsx';

export function ShowedPage({ film, index, route, steering }: Omit<ViewProps, 'seen'>) {
  const phone = usePhone();
  const list = film.references.length ? <RefList references={film.references} index={index} steering={steering} />
    : <p className="nothing-yet">You have shown us nothing yet.</p>;
  return (
    <WithForm film={film} index={index} route={route} at="/words/showed" name="Show us something" help="Bring a picture or a link, and say why." first="picture">
      {phone ? <div className="showed">{list}</div> : (
        <Panel main icon="deck" name="What you showed us" className="showed" count={film.references.length || undefined}
          help="Pictures and links you brought, newest first, and what the crew used them for.">{list}</Panel>
      )}
    </WithForm>
  );
}
