/** What strangers told who saw stills of the film and knew nothing: beside the film, after what we meant. */
import type { FirstSight } from '../../../server/read/first-sight.ts';

function Part({ name, lines, className }: { name: string; lines: string[]; className?: string }) {
  if (!lines.length) return null;
  return <section className={className}><h2>{name}</h2>{lines.map((l, i) => <p key={i}>{l}</p>)}</section>;
}
const one = (line?: string) => (line ? [line] : []);

export function Told({ sight }: { sight: FirstSight }) {
  return (
    <aside className="st-told" aria-label="What strangers saw">
      <Part name="What we meant" lines={one(sight.meant)} className="meant" />
      {sight.strangers.map((s) => <Part key={s.name} {...s} />)}
      <Part name="What nobody saw" lines={one(sight.missed)} />
      <Part name="Why you see it all the same" lines={one(sight.anyway)} />
      <Part name="Side by side" lines={sight.compared} />
    </aside>
  );
}
