/**
 * When a film fills the screen: they pressed the turn button, or they hold the phone sideways and have not closed it.
 * Turned back upright, it is where it was.
 */
import { useEffect, useRef } from 'react';
import { useSideways } from '../ui/useNarrow.ts';
import { close, offerTurn, useAsked, useShut } from './theatre.ts';

/** `start`: makes the film run, inside the tap. Without `offered` this film never fills the screen. */
export function useTheatre(offered: boolean, start: () => void) {
  const asked = useAsked();
  const shut = useShut();
  const sideways = useSideways();
  const was = useRef(sideways);
  useEffect(() => {
    if (was.current === sideways) return;
    was.current = sideways;
    if (!sideways) close(false);
  }, [sideways]);
  const begin = useRef(start);
  begin.current = start;
  useEffect(() => (offered ? offerTurn(() => begin.current()) : undefined), [offered]);
  return { full: offered && (asked || (sideways && !shut)), close: () => close(sideways) };
}
