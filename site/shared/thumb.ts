/** The address of a small picture. The page and the server must write it alike, or a picture is fetched twice. */
export const thumbUrl = (path: string, v?: number, width = 360) => `/api/thumb?p=${encodeURIComponent(path)}&w=${width}${v ? `&v=${v}` : ''}&lit=1`;
