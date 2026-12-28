/** What /api/studio gives. Paths are relative to the film's folder, times are epoch milliseconds. */
export interface StudioPicture { path: string; title: string; mtime: number; film?: boolean }
export interface StudioPageRef { path: string; title: string; what?: string; mtime?: number }

export interface StudioPlace { key: string; title: string }

export interface StudioTalk {
  /** its page, from the film's folder */
  path: string;
  title: string;
  model: string;
  /** "2026-12-26 19:17", as the record has it */
  start: string;
  last: string;
  turns: number;
  /** others that started on the same folder within 30 minutes */
  rivals: number;
  /** the titles of the critics who were sent to the same work, then or later */
  critics: string[];
  isCritic: boolean;
  /** the scene or place it worked on */
  place: StudioPlace;
  /** true when the maker has said something back */
  handedBack?: boolean;
  /** the first sentence of the maker's hand-back */
  came?: string;
  /** where the searched words stand */
  snippet?: string;
}

export interface StudioPart {
  /** kind/name */
  id: string;
  title: string;
  what: string;
  picture?: StudioPicture;
  card?: string;
}
export interface StudioKind { name: string; title: string; parts: StudioPart[] }
export interface StudioOwned { kinds: StudioKind[] }
export interface StudioUse { path: string; title: string }
export interface StudioPartDetail { part: StudioPart; used: StudioUse[] }

export interface StudioTalks { talks: StudioTalk[]; all: number }

export interface StudioTurn { hour: string; who: 'director' | 'maker'; text: string }
export interface StudioPageText {
  path: string;
  title: string;
  what?: string;
  text: string;
  mtime: number;
  /** only for a talk */
  turns?: StudioTurn[];
  talk?: StudioTalk;
}
