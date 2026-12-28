/** The one page of the site, with what it must know before its first picture: the production's name and where its pages lie. */
import { DIR } from '../../shared/folders.ts';
import { production } from '../production.ts';

const escaped = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function withProduction(html: string): string {
  const { name, patron, readonly } = production;
  const told = escaped(JSON.stringify({ name, patron, readonly, folders: DIR }));
  return html.replace(/<title>[^<]*<\/title>/, () => `<title>${escaped(name)} · Greenlight</title>\n    <meta name="production" content="${told}" />`);
}
