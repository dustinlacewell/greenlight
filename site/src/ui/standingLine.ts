/**
 * A line to the server that stands while the page is seen, and with `hiddenToo` also behind another tab. A browser allows
 * six to one address, and every page holds its own: pages that were left, or lie hidden, would leave none for the rest.
 * When the page is seen again the line is laid anew: a phone that wakes up may hold a dead one without knowing it.
 */
export function standingLine(open: () => void, close: () => void, hiddenToo = false): () => void {
  let stands = false;
  const set = (seen: boolean) => { if (stands) close(); stands = seen; if (seen) open(); };
  const turned = () => { if (!(document.hidden && hiddenToo && stands)) set(hiddenToo || !document.hidden); };
  const left = () => set(false);
  // A page the browser brings back whole, by its Back button, was only left and never loaded anew.
  const back = (e: PageTransitionEvent) => { if (e.persisted) turned(); };
  document.addEventListener('visibilitychange', turned);
  addEventListener('pagehide', left);
  addEventListener('pageshow', back);
  turned();
  return () => {
    set(false);
    document.removeEventListener('visibilitychange', turned);
    removeEventListener('pagehide', left);
    removeEventListener('pageshow', back);
  };
}
