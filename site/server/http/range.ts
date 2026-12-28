/** One byte range of a file, as a video element asks when it seeks. */
export interface Range { start: number; end: number }

export function byteRange(header: string | undefined, size: number): Range | 'whole' | 'none' {
  if (!header) return 'whole';
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (!m[1] && !m[2])) return 'whole';
  const start = m[1] ? +m[1] : Math.max(0, size - +m[2]);
  const end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  return start > end || start >= size ? 'none' : { start, end };
}
