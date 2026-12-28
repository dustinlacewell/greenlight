import { useEffect, useState } from 'react';

/** The time, looked at again every so often. */
export function useNow(every = 20_000) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [every]);
  return now;
}
