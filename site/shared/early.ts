/** What the page at an address needs first. A day's page stands on the day alone: the film follows when its pictures have come. */
import { newAddress } from './old-addresses.ts';

const DAY = /^\/day\/(\d{4}-\d\d-\d\d(?:\/media)?)$/;
export const standsAlone = (path: string): boolean => DAY.test(newAddress(path));
/** The door the browser is told of with the page itself, so that it doesn't wait for the page's own code to ask. */
export const firstAsked = (path: string): string => {
  const day = DAY.exec(newAddress(path))?.[1];
  return day ? `/api/history/${day}` : '/api/state';
};
