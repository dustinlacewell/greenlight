/** The title of what stands at the right. `Go` reads it there, to name the way back. */
export const Title = ({ says, count }: { says: string; count?: string }) => (
  <header className="dp-title" data-title={says}><h1>{says}</h1>{count && <small>{count}</small>}</header>
);
