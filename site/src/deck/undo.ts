/**
 * The Undo bar belongs over the foot of the picture, just above the name. Each card puts it there, from here; while a
 * film plays the styles move it under the name, so that nothing lies over the player.
 */
import { createContext, useContext, type ReactNode } from 'react';

export const UndoBar = createContext<ReactNode>(null);
export const useUndoBar = () => useContext(UndoBar);
