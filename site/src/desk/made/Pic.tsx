/** A picture of the work, or one still cut out of a sheet, or the wave of a sound. It fills the box it is given. */
import type { MadePic } from '../../../server/model/made-types.ts';
import type { Wave } from '../../../shared/types.ts';
import { thumbUrl } from '../../api.ts';
import { useStudio } from '../studio/useStudio.ts';

function Loudness({ path }: { path: string }) {
  const { data } = useStudio<Wave>(`/api/wave?p=${encodeURIComponent(path)}`);
  const bars = data?.bars ?? [];
  return (
    <svg className="made-pic made-wave" viewBox={`0 0 ${Math.max(1, bars.length) * 2} 40`} preserveAspectRatio="none" role="img" aria-label="A sound">
      {bars.map((v, i) => <rect key={i} x={i * 2} y={20 - v * 18} width={1.2} height={Math.max(0.6, v * 36)} />)}
    </svg>
  );
}

/** `wide`: about how many dots wide the whole picture is needed. */
export function Pic({ pic, wide = 360 }: { pic: MadePic; wide?: number }) {
  if (pic.sound) return <Loudness path={pic.path} />;
  const src = thumbUrl(pic.path, pic.mtime, wide);
  const c = pic.cell;
  if (!c) return <img className="made-pic" src={src} alt="" />;
  return (
    <svg className="made-pic" viewBox={`${c.x} ${c.y} ${c.w} ${c.h}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label="A still">
      <image href={src} width={c.of.w} height={c.of.h} preserveAspectRatio="none" />
    </svg>
  );
}
