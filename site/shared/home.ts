/** Names under which a machine speaks to itself: one who asks for the site by such a name sits at it. Pure. */
export const HOME = ['127.0.0.1', 'localhost', '[::1]'];
export const atHome = (hostname: string) => HOME.includes(hostname);
