/** The film as the page has it, so that a component of a thing needs only to be told which thing. */
import { createContext, useContext } from 'react';
import type { State } from '../../shared/types.ts';
import type { Index } from '../film-index.ts';
import type { Steering } from '../steering.ts';

export interface Here { film: State; index: Index; steering: Steering }

const Around = createContext<Here | undefined>(undefined);
export const HereProvider = Around.Provider;

export function useHere(): Here {
  const here = useContext(Around);
  if (!here) throw new Error('a thing stands outside of the film');
  return here;
}
