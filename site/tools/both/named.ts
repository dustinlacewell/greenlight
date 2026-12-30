/** Files that the pages of a production name. */
import { jsonOf } from '../../../core/formats/json.ts';
import { sent } from '../../../core/formats/sent.ts';
import { page, type Production } from '../../../core/production.ts';

export const sentFiles = (p: Production): string[] => sent(page(p, p.pages.sent)).map((s) => s.file);
export const hearts = (p: Production): string[] => {
  const rows = jsonOf(page(p, p.pages.hearts));
  return Array.isArray(rows) ? rows.flatMap((r: { file?: string }) => r.file ?? []) : [];
};
