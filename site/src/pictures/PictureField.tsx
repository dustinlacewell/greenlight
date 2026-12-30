/**
 * What gives a field its pictures. It stands around the field: paste and drop put a picture in, the quiet button at the
 * end of the field opens the photos, and the row of what goes with the words stands above it.
 */
import type { ReactNode } from 'react';
import { PictureButton } from './PictureButton.tsx';
import { PictureRow } from './PictureRow.tsx';
import { usePutIn } from './usePutIn.ts';
import type { Pictures } from './usePictures.ts';

interface Props { pics: Pictures; children: ReactNode; className?: string; /** it is the one field of its page: a paste beside it is meant for it */ alone?: boolean }

export const PictureField = ({ pics, children, className = '', alone }: Props) => (
  <div className={`pic-field ${className}`} {...usePutIn(pics, alone)}>
    <PictureRow pics={pics} />
    <div className="pic-line">{children}<PictureButton pics={pics} /></div>
  </div>
);
