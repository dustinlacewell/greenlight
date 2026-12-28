/** The small picture a try is shown by: of a film, its middle. */
import type { SyntheticEvent } from 'react';
import type { TryMark } from '../../../server/read/studio-shapes.ts';
import { thumbUrl } from '../../api.ts';

export const faceUrl = (mark: TryMark, width: number): string =>
  `${thumbUrl(mark.file, mark.at, width)}${mark.kind === 'video' ? '&at=1' : ''}`;

/** A file that is being written just now has no picture yet: its place stays dark, with no broken sign. */
export const hide = (e: SyntheticEvent<HTMLImageElement>) => { e.currentTarget.style.visibility = 'hidden'; };
