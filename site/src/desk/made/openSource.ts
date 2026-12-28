/** The one door from a piece to its source: a picture, a film, a sound or a place in a talk opens over the page. */
import type { MadePic } from '../../../server/model/made-types.ts';
import { open } from '../../things/open.ts';
import { hours } from '../../ui/format.ts';
import { fileThing, talkThing } from '../../things/thing.ts';

export type Source = { file: MadePic; name?: string } | { talk: string; hour?: string };
/** What a draft is called: its line of work and its hour. */
export const draftName = (work: string, hour: string) => `${work}, ${hours(hour)}`;

export type OpenSource = (source: Source) => void;

export const openSource: OpenSource = (s) =>
  open('talk' in s ? talkThing(s.talk, s.hour) : fileThing(s.file.path, { name: s.name, cell: s.file.cell }));
