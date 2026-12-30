const two = (n: number) => String(n).padStart(2, '0');
/** A time as the pages have it: "2026-12-26 19:17". */
export const clockText = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
