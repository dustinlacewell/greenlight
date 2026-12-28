/** A sound as its shape: how loud it is from the first second to the last. */
import { useEffect, useState } from 'react';
import type { Wave as Shape } from '../../../shared/types.ts';

const asked = new Map<string, Promise<number[]>>();
function barsOf(path: string, v?: number): Promise<number[]> {
  const url = `/api/wave?p=${encodeURIComponent(path)}${v ? `&v=${v}` : ''}`;
  let have = asked.get(url);
  if (!have) {
    asked.set(url, (have = fetch(url).then(async (a) => (a.ok ? ((await a.json()) as Shape).bars : []))));
    have.catch(() => asked.delete(url));
  }
  return have;
}

export function Wave({ path, v }: { path: string; v?: number }) {
  const [bars, setBars] = useState<number[]>([]);
  useEffect(() => {
    let alive = true;
    barsOf(path, v).then((b) => { if (alive) setBars(b); }, () => {});
    return () => { alive = false; };
  }, [path, v]);
  const top = Math.max(1e-6, ...bars);
  return (
    <svg className="swave" viewBox={`0 0 ${Math.max(1, bars.length)} 100`} preserveAspectRatio="none" aria-hidden="true">
      {bars.map((b, i) => {
        const h = Math.max(2, Math.sqrt(b / top) * 90);
        return <rect key={i} x={i} y={50 - h / 2} width={0.8} height={h} />;
      })}
    </svg>
  );
}
