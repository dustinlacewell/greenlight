/** A filled tick: what they chose. An empty ring: the crew's bet. */
export const Tick = () => (
  <i className="bet-tick" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="16" height="16"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" /></svg>
  </i>
);

export const Ring = () => <i className="bet-ring" aria-hidden="true" />;

export const Legend = () => (
  <p className="bet-legend">
    <span><Tick />You</span>
    <span><Ring />The crew's bet</span>
  </p>
);
