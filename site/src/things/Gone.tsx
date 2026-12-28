/** What a link opens when the thing it names is no longer there. */
import { Frame } from './Frame.tsx';

export const Gone = ({ what }: { what: string }) => (
  <Frame name="Not there"><div className="opened-read"><p className="nothing-yet">This {what} is not there any more.</p></div></Frame>
);
