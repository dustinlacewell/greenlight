import { expect, it } from 'vitest';
import type { PeerRow, PeersNow } from '../../shared/peers.ts';
import { heardOf, newsOf, type Heard } from '../../src/settings/peers/news.ts';

const NOW = 1_000_000;
const peer = (more: Partial<PeerRow> = {}): PeerRow => ({ name: 'next-door', here: true, files: 5, taken: 0, better: 0, ...more });
const look = (more: Partial<PeersNow> = {}): PeersNow => ({ name: 'harbour', runs: true, invites: [], joined: {}, share: { on: [] }, peers: [peer()], ...more });
const invite = { id: 'a1', until: NOW + 1 };
/** What is said over a row of looks. */
function told(...looks: PeersNow[]): string[] {
  let heard: Heard | undefined;
  return looks.flatMap((now) => { const news = heard ? newsOf(heard, now, NOW) : []; heard = heardOf(now, heard); return news.map((one) => one.words); });
}

it('says nothing where nothing happened', () => expect(told(look(), look())).toEqual([]));

it('tells of a peer that joined, once, and not of the invite it used', () => {
  expect(told(look({ peers: [], invites: [invite] }), look({ joined: { a1: 'next-door' }, peers: [peer({ here: false, files: undefined })] }), look({ peers: [peer({ files: undefined })] }), look()))
    .toEqual(['Next door joined', 'Next door shared 5 files']);
  expect(told(look({ peers: [], invites: [invite] }), look())).toEqual(['Next door joined']);
});

it('tells who went and came back, but not of the connecting in between', () => {
  const connects = look({ peers: [peer({ here: false })] });
  expect(told(look(), look({ peers: [peer({ here: false, trouble: 'away' })] }), connects, look())).toEqual(['Next door disconnected', 'Next door reconnected']);
  expect(told(look(), look({ runs: false, peers: [peer({ here: false })] }), connects, look())).toEqual([]);
  expect(told(connects, look())).toEqual([]);
});

it('tells what stops a peer', () => {
  expect(told(look(), look({ peers: [peer({ here: false, trouble: 'unknown' })] }))).toEqual(['Next door needs a new invite']);
  expect(told(look({ peers: [peer({ folder: 'P:/next-door' })] }), look({ peers: [peer({ folder: 'P:/next-door', here: false })] }))).toEqual(['Next door: folder missing']);
  expect(told(look(), look({ trouble: 'No network.' }), look())).toEqual(['Peers unreachable', 'Peers reachable again']);
});

it('tells what came, what was taken and what got better', () => {
  expect(told(look(), look({ peers: [peer({ files: 8 })] }), look({ peers: [peer({ files: 8, taken: 1 })] }), look({ peers: [peer({ files: 8, taken: 1, better: 1 })] })))
    .toEqual(['Next door shared 3 more files', 'Took 1 thing from Next door', 'Next door improved 1 thing you took']);
});

it('tells our own changes, wherever they were made', () => {
  expect(told(look(), look({ share: { on: ['stock/sound'] } }), look())).toEqual(['Now sharing 1 folder', 'Stopped sharing']);
  expect(told(look({ invites: [invite] }), look())).toEqual(['Invite withdrawn']);
  expect(told(look({ invites: [{ ...invite, until: NOW - 1 }] }), look())).toEqual(['Invite expired']);
  expect(told(look({ invites: [invite] }), look({ runs: false }))).toEqual([]);
  expect(told(look(), look({ peers: [] }))).toEqual(['Next door removed']);
});
