/** What we own: what they loved, what can be used again, and what each scene starts with. */
import { useState } from 'react';
import type { Shelf } from '../../../server/read/studio-shapes.ts';
import { LovedRow } from './LovedRow.tsx';
import { PartCard } from './PartCard.tsx';
import { PartsGrid } from './PartsGrid.tsx';
import { SceneStacks } from './SceneStacks.tsx';
import { useStudio } from './useStudio.ts';
import { Waiting } from './Waiting.tsx';

export function OwnedPage({ query, stamp }: { query: URLSearchParams; stamp: unknown }) {
  const part = query.get('part') ?? undefined;
  const { data, failed } = useStudio<Shelf>('/api/studio/shelf', stamp);
  const [lit, setLit] = useState<string>();
  if (!data) return <Waiting failed={failed} />;
  return (
    <div className="own-room">
      <div className="own" data-help="What you loved and whether it is kept, the parts, and what each scene has so far. A press opens a thing.">
        {data.loved.length > 0 && <LovedRow loved={data.loved} />}
        <PartsGrid parts={data.parts} lit={part ?? lit} onLight={setLit} />
        <SceneStacks shelf={data} lit={part ?? lit} onLight={setLit} />
      </div>
      {part && <PartCard id={part} stamp={stamp} />}
    </div>
  );
}
