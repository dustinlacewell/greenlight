/** The site a link leads to; a link that cannot be read is a link all the same. Pure. */
export function siteOf(link?: string): string {
  try { return new URL(link!).hostname.replace(/^www\./, ''); } catch { return 'link'; }
}
