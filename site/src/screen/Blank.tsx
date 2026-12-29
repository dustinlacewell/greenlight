/** The picture of what has none: its words on the dark ground, in the shape of the pictures around it. */
import type { ReactNode } from 'react';

export const Blank = ({ children }: { children: ReactNode }) => <i className="blank"><strong>{children}</strong></i>;
