/** Where a thing stands in Judge: in the row of what waits, or, judged before, by its file. */
export const cardAddress = (key: string): string => `/judge?at=${encodeURIComponent(key)}`;
export const fileAddress = (file: string): string => `/judge?f=${encodeURIComponent(file)}`;
