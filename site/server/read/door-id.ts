/** The piece an address asks for: /api/studio/play/harbour%2Ffirst-boat. Pure. */
import { ID } from '../../shared/folders.ts';

export function idIn(url: URL): string | undefined {
  try {
    const id = decodeURIComponent(url.pathname.split('/').slice(4).join('/'));
    return ID.test(id) ? id : undefined;
  } catch { return undefined; }
}
