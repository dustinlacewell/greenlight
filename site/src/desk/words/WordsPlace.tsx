/** Your words: what you said, what you showed us and, where the crew bets on your choice, how it did. A page each, on the desk and on the phone. */
import type { ViewProps } from '../../film/FilmView.tsx';
import { PlaceTabs } from '../../ui/PlaceTabs.tsx';
import { BetsPage } from '../bet/BetsPage.tsx';
import { pageOf, PARTS } from '../places.ts';
import { useCounts } from '../useCounts.ts';
import { SaidPage } from './SaidPage.tsx';
import { ShowedPage } from './ShowedPage.tsx';

export function WordsPlace(props: Omit<ViewProps, 'seen'>) {
  const news = useCounts().library;
  const page = pageOf(props.route)!.id;
  return (
    <div className="place">
      <PlaceTabs pages={PARTS.words} on={page} marks={{ '': !!news && <i className="news" title="new answers">{news}</i> }} />
      {page === 'showed' ? <ShowedPage {...props} /> : page === 'eye' ? <BetsPage film={props.film} /> : <SaidPage {...props} />}
    </div>
  );
}
