/** The one page of the site, with what it must know before its first picture: the production's name and where its pages lie. */
import { DIR } from '../../shared/folders.ts';
import { production } from '../production.ts';

const escaped = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const told = (html: string, title: string, what: object) =>
  html.replace(/<title>[^<]*<\/title>/, () => `<title>${escaped(title)}</title>\n    <meta name="production" content="${escaped(JSON.stringify(what))}" />`);

/** The page of a production whose settings can't be used: it is told why, and nothing else. */
export const withRefusal = (html: string, refused: string): string => told(html, 'Greenlight', { refused });

/** `home`: it is opened on this machine. From outside, films are watched on YouTube where the production lists them. */
export function withProduction(html: string, home = true): string {
  const { name, patron, readonly, extras } = production;
  const away = !!extras.youtube && !home;
  return told(html, `${name} · Greenlight`, { name, patron, readonly, away, folders: DIR, older: extras.older, bets: !!extras.bets });
}
