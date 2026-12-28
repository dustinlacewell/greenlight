/** All pictures, films and sounds of an effort, newest first. Each opens as itself, and there one can speak of it. */
import type { Shot } from '../../shared/effort.ts';
import { Plate } from '../lines/Plate.tsx';
import { day, hour } from '../ui/format.ts';
import { useAsked } from '../ui/useAsked.ts';
import type { TabProps } from './EffortPage.tsx';
import { Waits } from './Waits.tsx';

interface Day { name: string; shots: Shot[] }
const daysOf = (all: Shot[]): Day[] => all.reduce<Day[]>((out, shot) => {
  const name = day(shot.mtime);
  if (out.at(-1)?.name === name) out.at(-1)!.shots.push(shot); else out.push({ name, shots: [shot] });
  return out;
}, []);

export function MediaTab({ row }: TabProps) {
  const { got, lost } = useAsked<{ media: Shot[] }>(`/api/effort/${encodeURIComponent(row.id)}/media`, { every: 8000 });
  if (!got) return <Waits lost={lost} />;
  if (!got.media.length) return <p className="nothing-yet">There is no picture and no film of this yet.</p>;
  return (
    <>
      {daysOf(got.media).map((d) => (
        <section key={d.name} className="media-day">
          <h3 className="day-head">{d.name}</h3>
          <ul className="media-grid">{d.shots.map((s) => <li key={s.path}><Plate shot={s} width={360} /><time>{hour(s.mtime)}</time></li>)}</ul>
        </section>
      ))}
    </>
  );
}
