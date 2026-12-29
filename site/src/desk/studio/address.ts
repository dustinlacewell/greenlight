/** The addresses of what the whole crew shares. What is open is in the address, so back works and a link can be sent. Pure. */
const STUDIO = '/studio';
export const OWNED = `${STUDIO}/owned`;
export const TALKS = `${STUDIO}/talks`;

const withQuery = (path: string, query: Record<string, string | undefined>) => {
  const q = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => !!e[1])).toString();
  return q ? `${path}?${q}` : path;
};

export const ownedAt = (part?: string, scene?: string) => withQuery(OWNED, { scene, part });
export const talksAt = (page?: string, q?: string) => withQuery(TALKS, { q, page });
