/** What this computer calls its file browser. The page stands at home when it asks, so the browser's platform is the server's. Pure. */
export const browserName = (platform: string): string => (/^win/i.test(platform) ? 'Explorer' : /^mac/i.test(platform) ? 'Finder' : 'folder');
