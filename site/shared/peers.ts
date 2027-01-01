/**
 * The peers as the page of the settings knows them (docs/formats/peers.md).
 *
 *   GET  /api/peers/state                       -> PeersNow
 *   POST /api/peers/invite    { as }            -> Invited     the line is told here once and never again
 *   POST /api/peers/withdraw  { id }            -> PeersNow
 *   POST /api/peers/join      { line, as }      -> { name }    may take half a minute
 *   POST /api/peers/remove    { name }          -> PeersNow    what was taken stays
 *   POST /api/peers/peer      { name }          -> PeerPage
 *   POST /api/peers/choice    { share? }        -> Choice      what would go if this were shared; nothing is saved
 *   POST /api/peers/share     { share }         -> PeersNow
 *   POST /api/peers/read      { path }          -> Read        one of our own files, before it goes
 *
 * No for an answer is 400 { error: "a plain sentence" }.
 */
type Trouble = 'away' | 'unknown' | 'bad';
/** What only the program knows that holds the line to them. */
export interface Live {
  /** how the last one was told to see us */
  name: string;
  /** why no peer can be reached at all */
  trouble?: string;
  /** open ones, until when in epoch milliseconds */
  invites: { id: string; until: number }[];
  /** by the invite, the peer that came with it */
  joined: Record<string, string>;
  peers: Record<string, { here: boolean; last?: number; trouble?: Trouble; words?: string }>;
}
export interface PeerRow {
  /** as greenlight.json and the commands have it */
  name: string;
  here: boolean;
  /** when it was last there; missing: never yet */
  last?: number;
  trouble?: Trouble;
  /** the whole sentence about it */
  words?: string;
  /** of a production on this computer */
  folder?: string;
  /** missing: we have not looked yet */
  files?: number;
  /** things we took, and those of them that it has made better since */
  taken: number;
  better: number;
}
export interface PeersNow extends Omit<Live, 'peers'> {
  /** false: the program that talks with the peers does not run */
  runs: boolean;
  /** `files`, `held` are missing while it is looked */
  share: { on: string[]; files?: number; held?: number };
  peers: PeerRow[];
  /** goes with every POST, in TOKEN_HEADER; only in the answer to the GET */
  token?: string;
}
export interface Invited { id: string; line: string; until: string }

/** `path`: as `share` names it. */
export interface Option { path: string; kind: 'department' | 'stock'; files: number }
export interface Choice {
  options: Option[];
  share: string[];
  /** `path` as it lies in our production */
  goes: { path: string; size: number; of: string }[];
  held: { path: string; why: string }[];
}
export type Read = { text: string } | { picture: string } | { neither: true };
export interface PeerPage { things: { name: string; files: number; taken: boolean; better: boolean }[] }
