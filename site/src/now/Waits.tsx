/** The room of a list that has not come yet. */
export const Waits = ({ lost }: { lost: boolean }) => (
  <div className="now-coming" aria-busy="true">{lost ? <p>The server does not answer. This page tries again by itself.</p> : [0, 1, 2].map((i) => <i key={i} />)}</div>
);
