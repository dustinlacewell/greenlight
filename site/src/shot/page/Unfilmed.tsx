/** Where nothing was made of a shot yet: the empty picture, and the way to talk about it. */
import { keep, kept } from '../../deck/kept.ts';
import { askAddress } from '../../director/address.ts';
import { production } from '../../production.ts';
import { go } from '../../route.ts';
import '../../styles/glass.css';

/** The box of the director; what is half written there stays. */
const BOX = 'director';

export function Unfilmed({ id, name, words = 'Not filmed yet' }: { id: string; name: string; words?: string }) {
  const talk = () => {
    if (!kept(BOX, '').trim()) keep(BOX, `${name}: `);
    go(askAddress({ thing: id }));
  };
  return (
    <section className="ed-view" aria-label="The picture">
      <div className="ed-glass">
        <div className="ed-blank sp-unfilmed"><span>{words}</span>{!production.readonly && <button onClick={talk}>Talk about it with the Director</button>}</div>
      </div>
    </section>
  );
}
