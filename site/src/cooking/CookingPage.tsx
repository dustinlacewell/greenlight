/** Cooking: the graphics card. What it draws now, what waits for it, and what came out today. */
import type { CardPage, EffortRow } from '../../shared/effort.ts';
import { useEfforts } from '../now/useEfforts.ts';
import { Waits } from '../now/Waits.tsx';
import { hour } from '../ui/format.ts';
import { useAsked } from '../ui/useAsked.ts';
import { useNow } from '../ui/useNow.ts';
import { Came } from './Came.tsx';
import { Drawing } from './Drawing.tsx';
import { WaitRow } from './WaitRow.tsx';
import '../styles/cooking.css';

const nameOf = (efforts: EffortRow[], id?: string) => efforts.find((e) => e.id === id)?.name;

function Lists({ card, efforts }: { card: CardPage; efforts: EffortRow[] }) {
  const now = useNow(10_000);
  return (
    <>
      <section data-help="The piece of work that the graphics card draws at this moment.">
        <h2>Drawing now</h2>
        {card.now ? <Drawing row={card.now} name={nameOf(efforts, card.now.effort)} now={now} />
          : card.outside ? <p className="card-free">Another program holds the card. It didn’t get in line, so we don’t know what it draws.</p>
            : <p className="card-free">The card is free.{card.freeSince && <span> It has been since {hour(card.freeSince)}.</span>}</p>}
      </section>
      <section data-help="What waits for the card, in the order it will be drawn.">
        <h2>Waiting{card.waits.length > 0 && <i>{card.waits.length}</i>}</h2>
        {card.waits.length ? <ol className="card-rows">{card.waits.map((r, i) => <WaitRow key={r.key} row={r} place={i + 1} name={nameOf(efforts, r.effort)} now={now} />)}</ol>
          : <p className="nothing-yet">Nothing waits for the card.</p>}
      </section>
      <Came came={card.came} nameOf={(id) => nameOf(efforts, id)} />
    </>
  );
}

export function CookingPage() {
  const { got, lost } = useAsked<CardPage>('/api/card', { every: 4000 });
  const { efforts = [] } = useEfforts();
  return (
    <main className="cooking-page">
      <div className="cooking-column">
        <h1>Cooking</h1>
        <p className="page-says">All pictures and films are drawn by one graphics card, one piece of work after the other.</p>
        {got ? <Lists card={got} efforts={efforts} /> : <Waits lost={lost} />}
      </div>
    </main>
  );
}
