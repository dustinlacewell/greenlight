/** What the page at an address needs first. A day's page stands on the day alone: the film follows when its pictures have come. */
const DAY = /^\/history\/\d{4}-\d\d-\d\d(\/media)?$/;
export const standsAlone = (path: string): boolean => DAY.test(path);
/** The door the browser is told of with the page itself, so that it doesn't wait for the page's own code to ask. */
export const firstAsked = (path: string): string => (standsAlone(path) ? `/api${path}` : '/api/state');
