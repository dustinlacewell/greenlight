/** What stands in the reading region: a part of a department, a field, a page, or what a search found. */
import type { ReactNode } from 'react';
import type { Room } from '../../server/departments/shapes.ts';
import { pathOf, type At, type Whose } from './address.ts';
import { Front } from './front/Front.tsx';
import { ORDERS, partRow } from './names.ts';
import { BookPart } from './parts/BookPart.tsx';
import { FieldPart } from './parts/FieldPart.tsx';
import { ResearchPart } from './parts/ResearchPart.tsx';
import { SideBySide } from './parts/SideBySide.tsx';
import { TalksPart } from './parts/TalksPart.tsx';
import { ThinkingPart } from './parts/ThinkingPart.tsx';
import { ToolsPart } from './parts/ToolsPart.tsx';
import { WorkPart } from './parts/WorkPart.tsx';
import { PagePart } from './reading/PagePart.tsx';
import { Title } from './Title.tsx';

export const whoseOf = (room: Room): Whose => ({ id: room.id, digs: room.fields.map((f) => f.id) });

function Shelf({ room, whose, part }: { room: Room; whose: Whose; part: At['part'] }): ReactNode {
  switch (part) {
    case 'research': return <ResearchPart whose={whose} />;
    case 'handbook': case 'techniques': case 'masters': return <BookPart part={part} whose={whose} />;
    case 'thinking': return <ThinkingPart whose={whose} />;
    case 'tools': return <ToolsPart whose={whose} />;
    case 'work': return <WorkPart whose={whose} />;
    case 'talks': return <TalksPart whose={whose} />;
    default: return null;
  }
}

export function RoomMain({ room, at }: { room: Room; at: At }) {
  const whose = whoseOf(room);
  const path = pathOf(at);
  if (path) return <PagePart key={path} path={path} whose={whose} />;
  if (at.part === 'research' && at.rest) return <FieldPart key={at.rest} field={at.rest} whose={whose} />;
  if (at.part === 'talks' && at.rest) return <><Title says={ORDERS} /><TalksPart whose={whose} orders /></>;
  if (at.part === 'who') return <Front room={room} whose={whose} />;
  return <><Title says={partRow(at.part as 'who').name} /><Shelf room={room} whose={whose} part={at.part} /></>;
}

export function ResearchMain({ at, search }: { at: At; /** where no shelf beside it holds the search */ search?: ReactNode }) {
  if (at.rest === 'thesis') return <SideBySide />;
  const path = pathOf(at);
  if (path) return <PagePart key={path} path={path} />;
  return at.rest ? <FieldPart key={at.rest} field={at.rest} /> : <><Title says="All research" />{search}<ResearchPart /></>;
}
