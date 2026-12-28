/** What the server tells of the conversation around a file, and of the talks about a shot or scene. */
import type { Around, PlaceTalk } from '../../../shared/history.ts';
import { useAsked } from '../../ui/useAsked.ts';

const API = '/api/history/around';
export const useAround = (file?: string) => useAsked<Around>(file && `${API}?file=${encodeURIComponent(file)}`, { every: 20_000 });
export const usePlaceTalks = (id: string) => useAsked<{ talks: PlaceTalk[] }>(`${API}?place=${encodeURIComponent(id)}`, { every: 30_000 });
