/** The film before it has come: nothing is in it yet. A page that needs only its own answer can stand on it. */
import type { State } from '../shared/types.ts';

export const NO_FILM: State = {
  title: '', seconds: 0, sections: [], elements: [], cut: { scenes: [], stands: {}, stamp: '' }, entries: [], board: [], waiting: [], choices: [], asks: [], next: [], editable: false,
  underWay: [], inHand: '', dailies: '', after: [], references: [], hearts: [], feed: [], director: [], bell: { since: 0, read: {} }, unread: [],
};
