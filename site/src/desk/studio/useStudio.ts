/**
 * One reading of the studio. It is asked again when the film changes and when the window is looked at again; what
 * stands stays until the new has come, so that nothing jumps.
 */
import { useEffect, useState } from 'react';

export interface Reading<T> { data?: T; failed?: string }

const last = new Map<string, unknown>();

export function useStudio<T>(url: string | undefined, stamp?: unknown): Reading<T> {
  const [got, setGot] = useState<{ url?: string; data?: T; failed?: string }>({});
  const [looked, setLooked] = useState(0);
  useEffect(() => {
    const on = () => { if (!document.hidden) setLooked((n) => n + 1); };
    document.addEventListener('visibilitychange', on);
    window.addEventListener('focus', on);
    return () => { document.removeEventListener('visibilitychange', on); window.removeEventListener('focus', on); };
  }, []);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    fetch(url)
      .then(async (answer) => {
        if (!answer.ok) throw new Error(answer.status === 404 ? 'It is not there.' : 'It could not be read.');
        const data = (await answer.json()) as T;
        last.set(url, data);
        if (alive) setGot({ url, data });
      })
      .catch((e: Error) => { if (alive) setGot({ url, failed: e.message === 'Failed to fetch' ? 'The server does not answer.' : e.message }); });
    return () => { alive = false; };
  }, [url, stamp, looked]);
  if (!url) return {};
  if (got.url === url) return got;
  return { data: last.get(url) as T | undefined };
}
