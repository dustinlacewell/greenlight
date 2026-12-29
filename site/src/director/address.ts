/** /director?on=harbour/first-boat&file=…&at=12.4: the page with something pointed at already. Pure. */
import type { Point } from '../../shared/director.ts';

export const DIRECTOR = '/director';
export function pointIn(query: URLSearchParams): Point | undefined {
  const [thing, file, at] = [query.get('on'), query.get('file'), query.get('at')];
  const second = at === null || !(Number(at) >= 0) ? undefined : Number(at);
  return thing || file ? { ...(thing ? { thing } : {}), ...(file ? { file } : {}), ...(file && second !== undefined ? { second } : {}) } : undefined;
}
export function askAddress({ thing, file, second }: Point): string {
  const query = Object.entries({ on: thing, file, at: second }).flatMap(([k, v]) => (v === undefined ? [] : [`${k}=${encodeURIComponent(v).replaceAll('%2F', '/')}`]));
  return `${DIRECTOR}${query.length ? `?${query.join('&')}` : ''}`;
}
