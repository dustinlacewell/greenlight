/** Before the film's words are here: the same shapes in grey where the things will be, and the places. */
import { TabBar } from './Tabs.tsx';

export function Loading({ lost }: { lost: boolean }) {
  return (
    <div className="deck-app">
      <main className="deck loading" aria-busy="true">
        <header className="count"><div className="segs"><b /><b /><b /></div></header>
        {lost && <div className="offline" role="status"><span>No connection. Your answers wait on the phone.</span><button onClick={() => location.reload()}>Retry</button></div>}
        <div className="dcard">
          <div className="room"><i className="ghost" /><i className="ghost" /><i className="ghost" /><div className="name"><i className="bar-big" /><i className="bar-small" /></div></div>
          <div className="answers"><i /><i /><i /><i /></div>
        </div>
      </main>
      <TabBar on="judge" />
    </div>
  );
}
