/** First of all: an address from before is written as the page is called today. */
import { newAddress } from '../shared/old-addresses.ts';

const path = newAddress(location.pathname);
if (path !== location.pathname) history.replaceState(history.state, '', path + location.search + location.hash);
