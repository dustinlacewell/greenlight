/** The name of a work, where the page of verdicts gives it one: "Rope close-up". A title that is a file or its bare name is none. Pure. */
export function plainTitle(title?: string): string | undefined {
  const t = title?.trim();
  if (!t || /\.(png|jpe?g|webp|gif|mp4|webm|mov|wav|mp3|ogg|flac)\b/i.test(t) || /^[\w.-]*[-_][\w.-]*$/.test(t) || /: option \d$/.test(t)) return;
  return t;
}
