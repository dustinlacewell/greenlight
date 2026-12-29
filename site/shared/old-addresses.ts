/** Addresses that moved, so that a link kept from before still opens its page. The start page and the days became one: Home; the lists of the Library went to the departments; what they said and showed is told to the director. Pure. */
const MOVED: [RegExp, string][] = [
  [/^\/now\/?$/, '/'], [/^\/now\/(.+)$/, '/work/$1'],
  [/^\/history\/?$/, '/days'], [/^\/history\/(.+)$/, '/day/$1'],
  [/^\/library\/?$/, '/departments'],
  [/^\/words(\/(?!eye\/?$).*)?$/, '/director'],
];

/** Where a path stands today; what is asked after "?" stays as it is. */
export function newAddress(path: string): string {
  const [from, to] = MOVED.find(([was]) => was.test(path)) ?? [];
  return from ? path.replace(from, to!) : path;
}
