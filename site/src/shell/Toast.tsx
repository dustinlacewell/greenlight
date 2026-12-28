import type { Steering } from '../steering.ts';

/** One sentence on what was just done. */
export const Toast = ({ steering }: { steering: Steering }) => (steering.said ? <div className="toast" role="status" onClick={steering.hush}>{steering.said}</div> : null);
