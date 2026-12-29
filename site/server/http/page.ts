/** The one page of the site, with what it must know before its first picture: the production's name and where its pages lie. */
import { DIR } from '../../shared/folders.ts';
import { production } from '../production.ts';

const escaped = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** `home`: it is opened on this machine. From outside, films are watched on YouTube where the production lists them. */
export function withProduction(html: string, home = true): string {
  const { name, patron, readonly, extras } = production;
  const away = !!extras.youtube && !home;
  const told = escaped(JSON.stringify({ name, patron, readonly, away, folders: DIR, older: extras.older, bets: !!extras.bets }));
  return html.replace(/<title>[^<]*<\/title>/, () => `<title>${escaped(name)} · Greenlight</title>\n    <meta name="production" content="${told}" />`);
}
