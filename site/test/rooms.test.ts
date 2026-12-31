/** The rooms with a pretended agent: nobody real is started here. Each test says what must not go wrong. */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { feedOf, openProduction, talkOf } from '../../core/production.ts';
import { inAWord, isGone, MOST_BROKEN, standOf } from '../../core/rules/deliverable.ts';
import type { Agent, Heard, Order } from '../server/deliver/agent.ts';
import { roomsDisk } from '../server/deliver/disk.ts';
import { rooms } from '../server/deliver/rooms.ts';
import { RULES } from '../server/deliver/wake.ts';
import { goneRooms, roomWakes } from '../server/director/inbox/rooms.ts';
import { EMPTY } from '../server/director/inbox/inbox.ts';
import { NOW, studio } from './command/studio.ts';

const BOAT = 'harbour/first-boat';
const NONE = { first: 0, read: 0, written: 0 };
interface Ran extends Order { hear(h: Heard): void; ended: boolean; told: string[]; who: string }

/** A crew of three is called; `minutes` lets time go by, two seconds at a time. */
async function called({ only = 'light,sound,motion', broken = false, unprepared = false, pace = undefined as string | undefined } = {}) {
  let clock = Date.parse('2027-03-02T14:00:00');
  const s = studio({ now: () => new Date(clock) });
  const p = openProduction(s.root);
  const ran: Ran[] = [];
  const real = roomsDisk(p, () => clock);
  let said = clock;
  const disk = { ...real, lastSaid: () => said };
  let tries = 0;
  const open = () => rooms({
    pace: () => pace,
    disk, folder: s.root, now: () => clock,
    prepare: async ({ job }) => { tries++; if (unprepared) throw new Error('the disk is full'); s.put(`cache/${job}.md`, `Briefing of ${job}`); return { file: `cache/${job}.md`, read: 9, written: 1 }; },
    run: async (order, hear): Promise<Agent> => {
      if (broken) throw new Error('no such program');
      const who = /^You are (\w+), in/.exec(order.words)?.[1] ?? order.resume?.slice(2) ?? '';
      const one: Ran = { ...order, who, told: [], ended: false, hear: (h) => { if (h.is === 'ends') one.ended = true; hear(h); } };
      ran.push(one);
      hear({ is: 'session', id: order.resume ?? `s-${who}` });
      return { tell(words) { if (one.ended) return false; one.told.push(words); return true; }, end() { one.ended = true; return { first: 5, read: 70, written: 7 }; } };
    },
  });
  let program = open();
  const settle = () => new Promise((done) => setTimeout(done, 5));
  const look = async (seconds = 2, begins = true) => { clock += seconds * 1000; program.look(begins); await settle(); };
  const say = async (who: string, words: string, place = BOAT) => { said = clock; await s.call('room', place, 'say', who, words); };
  const start = async () => { await look(); await look(); };
  expect((await s.call('deliver', BOAT, 'One rope, wet', '--with', only)).code).toBe(0);
  return {
    ...s, p, ran, look, say, start,
    stand: () => standOf(real.events(BOAT)), events: () => real.events(BOAT), pages: () => real.pages(BOAT), now: () => clock, saidAt: () => said,
    at: (who: string) => ran.findLast((r) => r.who === who)!,
    rest(...who: string[]) { for (const w of who.length ? who : ran.filter((r) => !r.ended).map((r) => r.who)) ran.findLast((r) => r.who === w)!.hear({ is: 'ends', how: 'rests', tokens: NONE, words: '' }); },
    tries: () => tries,
    leave: () => program.leave(),
    async again() { program = open(); await look(); },
  };
}

describe('a crew that is called', () => {
  it('is prepared, then starts at the same moment, each knowing the others, and none is handed the order twice', async () => {
    const c = await called();
    await c.look();
    expect(c.ran).toEqual([]);
    await c.look();
    expect(c.ran.map((r) => r.who)).toEqual(['light', 'sound', 'motion']);
    expect(c.at('light').words).toContain('in the room of harbour/first-boat with sound and motion');
    expect(c.at('light').words).toContain('Briefing of first-boat-light');
    expect(c.at('light').words.match(/One rope, wet/g)).toHaveLength(1);
    expect(inAWord(c.stand())).toBe('running');
    c.rest();
    expect(inAWord(c.stand())).toBe('quiet');
    await c.look(3600);
    expect(c.ran).toHaveLength(3);
  });

  it('hears each other between the steps, once, and never itself', async () => {
    const c = await called();
    await c.start();
    await c.say('light', 'I begin with the rope.');
    expect(c.at('sound').between()).toContain('**14:00 light:** I begin with the rope.');
    expect(c.at('sound').between()).toBeUndefined();
    expect(c.at('light').between()).toBeUndefined();
    c.rest();
    await c.look(3600);
    // motion took no further step: it had not heard it, and is woken for it
    expect(c.ran.slice(3).map((r) => r.who)).toEqual(['motion']);
  });
});

describe('who sleeps', () => {
  it.each(['sound: how heavy is it?', 'Sound: can you make it heavier?', 'The rope is wet. Sound, what does that do?', 'I ask @sound for a creak'])('is woken at once by its name, and nobody else is: %s', async (words) => {
    const c = await called();
    await c.start();
    c.rest();
    await c.say('light', words);
    await c.look();
    expect(c.ran.slice(3).map((r) => r.who)).toEqual(['sound']);
    expect(c.at('sound')).toMatchObject({ resume: 's-sound' });
    expect(c.at('sound').words).toContain(words);
  });

  it.each(['There is hardly any sound here.', 'Sound carries far over water.'])('is not called where its name is only a word: %s', async (words) => {
    const c = await called();
    await c.start();
    c.rest();
    await c.say('light', words);
    await c.look();
    expect(c.ran).toHaveLength(3);
  });

  it('hears all else together, once the room is quiet', async () => {
    const c = await called();
    await c.start();
    c.rest();
    await c.say('light', 'The rope is wet now.');
    await c.look(RULES.quiet / 2000);
    await c.say('light', 'And it hangs lower.');
    await c.look(RULES.quiet / 2000 + 1);
    expect(c.ran).toHaveLength(3);
    await c.look(RULES.quiet / 2000);
    expect(c.ran.slice(3).map((r) => r.who)).toEqual(['sound', 'motion']);
    expect(c.at('sound').words).toMatch(/The rope is wet now\.[\s\S]*And it hangs lower\./);
  });

  it('is woken at once by the director and by the owner beneath a post; where they name one, the others wait', async () => {
    const c = await called();
    await c.start();
    c.rest();
    await c.say('director', 'The boat may not move.');
    await c.look();
    expect(c.ran).toHaveLength(6);
    c.rest();
    await c.say('director', 'motion: slower');
    await c.look();
    expect(c.ran.slice(6).map((r) => r.who)).toEqual(['motion']);
    c.rest();
    await c.look(RULES.quiet / 1000 + 2);
    c.rest();
    const before = c.ran.length;
    appendFileSync(join(c.root, feedOf(c.p, BOAT)), '{"id": "patron-1", "when": "2027-03-02T14:20:12", "who": "patron", "what": "comment", "of": "x-1", "words": "I like that"}\n');
    await c.look();
    expect(c.ran.length - before).toBe(3);
    expect(c.at('light').words).toContain('patron, beneath the post x-1:** I like that');
  });

  it('is told without a new start while a program of its own still runs', async () => {
    const c = await called();
    await c.start();
    c.rest('light', 'motion');
    c.at('sound').hear({ is: 'waits' });
    await c.say('light', 'sound: shorter');
    await c.look();
    expect(c.ran).toHaveLength(3);
    expect(c.at('sound').told).toHaveLength(1);
    c.rest('sound');
    await c.look(3600);
    expect(c.ran.map((r) => r.who).filter((w) => w === 'sound')).toHaveLength(1);
  });
});

describe('they do not wake each other for ever', () => {
  it('a wake after which nobody says anything wakes nobody', async () => {
    const c = await called();
    await c.start();
    c.rest();
    await c.say('light', 'It is wet.');
    await c.look(3600);
    c.rest();
    await c.look(3600);
    await c.look(3600);
    expect(c.ran).toHaveLength(5);
  });

  it('ends at the limit, says so once, and no word of the director lets it go on but --go-on', async () => {
    const c = await called({ only: 'light,sound' });
    await c.start();
    c.rest();
    for (let n = 0; n < RULES.wakes + 20; n++) {
      const [from, to] = n % 2 ? ['sound', 'light'] : ['light', 'sound'];
      await c.say(from, `${to}: thank you`);
      await c.look();
      c.rest();
    }
    expect(c.ran).toHaveLength(2 + RULES.wakes);
    expect(c.events().filter((e) => e.is === 'limit')).toHaveLength(1);
    await c.say('director', 'light: enough of that');
    await c.look();
    expect(c.ran).toHaveLength(2 + RULES.wakes);
    expect(await c.call('deliver', BOAT, '--go-on')).toMatchObject({ code: 0 });
    await c.look();
    expect(c.at('light').words).toContain('enough of that');
    expect(c.stand()).toMatchObject({ limited: false });
  });
});

describe('paused and finished', () => {
  it('a pause wakes nobody, tells who works, and keeps what was said', async () => {
    const c = await called();
    await c.start();
    c.rest('sound', 'motion');
    expect(await c.call('deliver', BOAT, '--pause', 'the card is taken')).toMatchObject({ code: 0 });
    expect(c.at('light').between()).toContain('paused by director: the card is taken');
    expect(c.at('light').between()).toBeUndefined();
    c.rest('light');
    await c.say('light', 'sound: keep this');
    await c.look(3600);
    expect(c.ran).toHaveLength(3);
    await c.call('deliver', BOAT, '--go-on');
    await c.look();
    expect(c.at('sound').words).toContain('sound: keep this');
  });

  it('is not finished while somebody works or has handed nothing in, unless one insists; then nobody wakes', async () => {
    const c = await called();
    await c.start();
    expect((await c.call('deliver', BOAT, '--finish')).err).toContain('Still at work: light, sound, motion');
    await c.say('light', 'studio/output/harbour/rope.png wet');
    c.rest();
    expect((await c.call('deliver', BOAT, '--finish')).err).toMatch(/^light made something here/);
    expect(await c.call('deliver', BOAT, '--finish', '--anyway')).toMatchObject({ code: 0 });
    await c.say('light', 'sound: still there?');
    await c.look(3600);
    expect(c.ran).toHaveLength(3);
    expect((await c.call('deliver', BOAT, 'Once more', '--with', 'light')).code).toBe(0);
    expect(c.stand()).toMatchObject({ round: 2, state: 'open' });
    expect(c.stand().crew[0].job).toBe('first-boat-light-2');
  });
});

describe('what dies', () => {
  it('a program that was ended beneath them: the next one goes on with the same agents, and no word is lost', async () => {
    const c = await called();
    await c.start();
    c.rest('sound', 'motion');
    await c.say('motion', 'sound: wait for me');
    await c.again();
    await c.look(6);
    expect(c.ran.slice(3).map((r) => [r.who, r.resume])).toEqual([['sound', 's-sound'], ['light', 's-light']]);
    expect(c.at('light').words).toMatch(/broke off[\s\S]*may still be running/);
  });

  it('an agent that breaks off comes back, then a new one of its department takes over, then it is given up and only its name tries again', async () => {
    const c = await called();
    await c.start();
    c.rest('sound', 'motion');
    const breaks = () => c.at('light').hear({ is: 'ends', how: 'broke', tokens: NONE, words: '', trouble: 'it fell' });
    breaks();
    await c.look();
    expect(c.ran).toHaveLength(3);
    await c.look(61);
    expect(c.at('light')).toMatchObject({ resume: 's-light' });
    breaks();
    await c.look(301);
    expect(c.at('light').resume).toBeUndefined();
    expect(c.at('light').words).toContain('was here before you');
    breaks();
    await c.look(901);
    breaks();
    await c.look(36_000);
    expect(c.stand().crew[0].broke).toBe(MOST_BROKEN);
    const many = c.ran.length;
    await c.look(36_000);
    expect(c.ran).toHaveLength(many);
    await c.say('sound', 'light: are you there?');
    await c.look();
    expect(c.ran).toHaveLength(many + 1);
  });

  it('a used-up plan is waited for and is nobody\'s fault', async () => {
    const c = await called({ only: 'light' });
    await c.start();
    c.at('light').hear({ is: 'ends', how: 'broke', tokens: NONE, words: '', trouble: 'limit', until: c.now() + 7200_000 });
    await c.look(7000);
    expect(c.ran).toHaveLength(1);
    await c.look(300);
    expect(c.at('light')).toMatchObject({ resume: 's-light' });
  });

  it('one that gives no sign is taken for dead, and a program that cannot start is no crash', async () => {
    const c = await called({ only: 'light' });
    await c.start();
    await c.look(3601);
    expect(c.ran[0].ended).toBe(true);
    expect(c.stand().crew[0]).toMatchObject({ broke: 1 });
    const none = await called({ only: 'light', broken: true });
    await none.start();
    expect(none.stand().crew[0]).toMatchObject({ broke: 1 });
  });
});

describe('a study made for the place', () => {
  it('is linked both ways, starts nobody, and what is posted there is heard here once', async () => {
    const c = await called();
    await c.start();
    expect(await c.call('deliver', 'harbour/quay', '--for', BOAT, '--as', 'light')).toMatchObject({ code: 0 });
    await c.look();
    expect(c.ran).toHaveLength(3);
    await c.call('feed', 'post', 'harbour/quay', 'first-boat-light', 'test', '-', 'The rope alone and wet, seen from below');
    await c.look();
    await c.look();
    expect(readFileSync(join(c.root, talkOf(c.p, BOAT)), 'utf8').match(/At harbour\/quay I posted a test/g)).toHaveLength(1);
    expect(c.at('sound').between()).toContain('The rope alone and wet, seen from below');
    expect(c.at('light').between()).toBeUndefined();
    expect((await c.call('deliver', 'harbour/quay')).out).toBe('harbour/quay: nobody was called\nMade for harbour/first-boat');
    expect((await c.call('deliver', BOAT)).out).toContain('Made for this place: harbour/quay');
  });
});

describe('the director', () => {
  it('hears what is said to it, and once that all is quiet; nothing else', async () => {
    const c = await called();
    await c.start();
    const wakes = () => roomWakes([{ place: BOAT, events: c.events(), pages: c.pages(), last: c.saidAt() }], c.now());
    await c.say('light', 'sound: how heavy is it?');
    await c.say('light', 'director: may the boat move?');
    expect(wakes().map((w) => w.words)).toEqual([expect.stringContaining('light says to you in the room of harbour/first-boat:')]);
    c.at('sound').between(); c.at('motion').between();
    c.rest();
    expect(wakes()).toHaveLength(1);
    await c.look(181);
    const quiet = wakes();
    expect(quiet[1].words).toContain('it is quiet in the room of harbour/first-boat');
    expect(wakes().map((w) => w.id)).toEqual(quiet.map((w) => w.id));
    await c.call('deliver', BOAT, '--finish', '--anyway');
    expect(wakes()).toEqual([]);
    const done = { ...EMPTY, done: { [quiet[0].id]: 1, 'room:harbour/first-boat:0:said:t1': 1 } };
    expect(goneRooms(done, [{ place: BOAT, events: c.events(), pages: c.pages(), last: 0 }])).toEqual(['room:harbour/first-boat:0:said:t1']);
  });
});

describe('one round after another', () => {
  it('a department whose old agent still works begins the new round only when that one is gone, and it is told so', async () => {
    const c = await called({ only: 'light,sound' });
    await c.start();
    c.rest('sound');
    await c.call('deliver', BOAT, '--finish', '--anyway');
    await c.call('deliver', BOAT, 'The quay as well', '--with', 'light,sound');
    await c.start();
    expect(c.ran.slice(2).map((r) => [r.who, r.job])).toEqual([['sound', 'first-boat-sound-2']]);
    const old = c.ran[0];
    expect(old.between()).toContain('is finished');
    expect(old.between()).toBeUndefined();
    old.hear({ is: 'ends', how: 'rests', tokens: NONE, words: '' });
    await c.look();
    expect(c.at('light').job).toBe('first-boat-light-2');
    expect(c.stand().crew.map((o) => !!o.runs)).toEqual([true, true]);
  });

  it('an old one that only waits for a program of its own is ended', async () => {
    const c = await called({ only: 'light' });
    await c.start();
    c.at('light').hear({ is: 'waits' });
    await c.call('deliver', BOAT, '--finish', '--anyway');
    await c.call('deliver', BOAT, 'Once more', '--with', 'light');
    await c.start();
    expect(c.ran[0].ended).toBe(true);
    expect(c.ran).toHaveLength(2);
  });
});

describe('calling one in', () => {
  it('by name from the room: it comes with its briefing and what was said, knows who is to be had, and holds nobody up', async () => {
    const c = await called({ only: 'light' });
    await c.start();
    expect(c.at('light').words).toMatch(/Not here, and to be had:\*\* motion, production and sound[\s\S]*costs a whole start/);
    c.rest();
    await c.say('light', 'Sound carries far here.');
    await c.look();
    expect(c.stand().crew).toHaveLength(1);
    await c.say('light', 'sound: how heavy is the rope?');
    await c.start();
    await c.look();
    expect(c.ran.slice(1).map((r) => r.who)).toEqual(['sound']);
    expect(c.at('sound').words).toMatch(/light called you in[\s\S]*Briefing of first-boat-sound[\s\S]*how heavy is the rope/);
    c.rest();
    await c.look(3600);
    expect(c.ran).toHaveLength(2);
  });

  it('the owner does it without any sign; the others are not held up, and hear it with the rest', async () => {
    const c = await called({ only: 'light' });
    await c.start();
    c.rest();
    appendFileSync(join(c.root, feedOf(c.p, BOAT)), '{"id": "patron-1", "when": "2027-03-02T14:20:12", "who": "patron", "what": "comment", "of": "x-1", "words": "What would sound make of this?"}\n');
    await c.start();
    await c.look();
    expect(c.ran.slice(1).map((r) => r.who)).toEqual(['sound']);
  });

  it('is over at the limit too', async () => {
    const c = await called({ only: 'light' });
    await c.start();
    c.rest();
    for (let n = 0; n < RULES.wakes; n++) { await c.say('director', 'light: once more'); await c.look(); c.rest(); }
    await c.say('light', 'sound: come');
    await c.start();
    expect(c.stand()).toMatchObject({ limited: true });
    expect(c.stand().crew).toHaveLength(1);
  });
});

describe('what it cost', () => {
  it('is counted for each department and over all rounds: the briefing, the starts, the wakes, the tokens', async () => {
    const c = await called({ only: 'light,sound' });
    await c.start();
    const rests = (who: string) => c.at(who).hear({ is: 'ends', how: 'rests', tokens: { first: 10, read: 100_000, written: 2000 }, words: '' });
    rests('light'); rests('sound');
    await c.say('sound', 'light: darker');
    await c.look();
    rests('light');
    const { out } = await c.call('deliver', BOAT);
    expect(out).toContain('- light (first-boat-light): asleep; 2 starts, 1 wake, 200 thousand tokens read, 4 thousand written');
    expect(out).toContain('- sound (first-boat-sound): asleep; 1 start, 0 wakes, 100 thousand tokens read');
    expect(out).toContain('In all: 3 starts, 1 wake, 300 thousand tokens read');
    await c.call('deliver', BOAT, '--finish', '--anyway');
    await c.call('deliver', BOAT, 'Once more', '--with', 'light');
    expect((await c.call('deliver', BOAT)).out).toContain('- the rounds before: 3 starts');
  });
});

describe('a program that falls', () => {
  it('again and again is not started for ever: later each time, then given up, until a new word calls', async () => {
    const c = await called({ only: 'light,sound' });
    await c.start();
    c.rest('sound');
    await c.say('sound', 'light: the wet rope');
    for (let n = 0; n < 12; n++) { await c.again(); await c.look(120); }
    expect(isGone(c.stand().crew[0])).toBe(true);
    const many = c.ran.filter((r) => r.who === 'light').length;
    expect(many).toBe(MOST_BROKEN);
    expect(roomWakes([{ place: BOAT, events: c.events(), pages: c.pages(), last: c.saidAt() }], c.now())[0].words).toContain('light broke off again and again');
    await c.say('sound', 'light: once more');
    await c.look();
    expect(c.ran.filter((r) => r.who === 'light')).toHaveLength(many + 1);
  });

  it('a newer version takes them over: nobody new meanwhile, all go on at once, and that is no failure', async () => {
    const c = await called({ only: 'light,sound' });
    await c.start();
    c.rest('sound');
    await c.say('light', 'sound: listen');
    await c.look(2, false);
    expect(c.ran).toHaveLength(2);
    c.leave();
    expect(c.ran[0].ended).toBe(true);
    expect(c.stand().crew[0]).toMatchObject({ broke: 0, cuts: 0, how: 'moved', cost: { read: 70 + 9 } });
    await c.again();
    expect(c.ran.slice(2).map((r) => [r.who, r.resume])).toEqual([['light', 's-light'], ['sound', 's-sound']]);
  });

  it('those at work are looked after while a newer version waits', async () => {
    const c = await called({ only: 'light' });
    await c.start();
    await c.look(3601, false);
    expect(c.ran[0].ended).toBe(true);
  });
});

describe('no word is lost', () => {
  it('what was handed over between two steps is handed over again to whoever comes after one that broke off', async () => {
    const c = await called({ only: 'light,sound' });
    await c.start();
    await c.say('sound', 'light: heavier');
    expect(c.at('light').between()).toContain('heavier');
    c.at('light').hear({ is: 'ends', how: 'broke', tokens: NONE, words: '', lost: true });
    await c.look(61);
    expect(c.at('light').words).toContain('heavier');
  });

  it('a talk that was shortened by hand is heard on', async () => {
    const c = await called({ only: 'light,sound' });
    await c.start();
    for (let n = 0; n < 5; n++) await c.say('sound', `A long remark about the rope, number ${n}`);
    c.at('light').between();
    c.rest();
    const page = join(c.root, talkOf(c.p, BOAT));
    writeFileSync(page, readFileSync(page, 'utf8').slice(0, -150));
    await c.say('sound', 'light: darker');
    await c.look();
    expect(c.at('light').words).toContain('light: darker');
  });

  it('the owner beneath a post of a study wakes the room it was made for; what stood at the study before stays there', async () => {
    const c = await called({ only: 'light,sound' });
    await c.start();
    c.rest();
    await c.call('feed', 'post', 'harbour/quay', 'light', 'test', '-', 'From last year');
    await c.call('deliver', 'harbour/quay', '--for', BOAT);
    appendFileSync(join(c.root, feedOf(c.p, 'harbour/quay')), '{"id": "patron-9", "when": "2027-03-02T14:20:12", "who": "patron", "what": "comment", "of": "x-1", "words": "No, darker."}\n');
    await c.look();
    expect(readFileSync(join(c.root, talkOf(c.p, BOAT)), 'utf8')).not.toContain('From last year');
    expect(c.ran.slice(2).map((r) => r.who)).toEqual(['light', 'sound']);
    expect(c.at('sound').words).toContain('No, darker. (written beneath a post at harbour/quay)');
  });
});

describe('a pause', () => {
  it('is told each time, and its end too', async () => {
    const c = await called({ only: 'light' });
    await c.start();
    for (const why of ['the card is taken', 'dinner']) {
      await c.call('deliver', BOAT, '--pause', why);
      expect(c.at('light').between()).toContain(why);
      await c.call('deliver', BOAT, '--go-on');
      expect(c.at('light').between()).toContain('the pause of harbour/first-boat is over');
    }
    expect(c.at('light').between()).toBeUndefined();
  });

  it('wakes whom it stopped in the middle, and nobody else, and reaches one that waits for its own program', async () => {
    const c = await called();
    await c.start();
    c.rest('motion');
    c.at('sound').hear({ is: 'waits' });
    await c.call('deliver', BOAT, '--pause', 'dinner');
    c.at('light').between();
    await c.look();
    expect(c.at('sound').told).toEqual([expect.stringContaining('dinner')]);
    c.rest();
    await c.call('deliver', BOAT, '--go-on');
    await c.look();
    expect(c.ran.slice(3).map((r) => r.who)).toEqual(['light', 'sound']);
    expect(c.at('light').words).toContain('The pause of harbour/first-boat is over');
    c.rest();
    await c.look(3600);
    expect(c.ran).toHaveLength(5);
  });
});

it('a briefing that cannot be written is tried three times, with waits, and then it goes without', async () => {
  const c = await called({ only: 'light', unprepared: true });
  for (let n = 0; n < 20; n++) await c.look();
  expect(c.tries()).toBe(2);
  await c.look(61);
  await c.look();
  expect(c.tries()).toBe(3);
  expect(c.at('light').words).toContain('Run `greenlight begin first-boat-light harbour/first-boat light` first');
  await c.look(3000);
  expect(c.tries()).toBe(3);
});

it('the pace is said at the start and again only after a while', async () => {
  const c = await called({ only: 'light', pace: '[The pace: over.]' });
  await c.start();
  expect(c.at('light').words).toContain('[The pace: over.]');
  expect(c.at('light').between()).toBeUndefined();
  for (let n = 0; n < 16; n++) await c.look(60);
  expect(c.at('light').between()).toContain('[The pace: over.]');
});

it('nobody is called while the plan is used too fast, unless the call says so; every department comes with --all', async () => {
  const s = studio();
  const at = +new Date(NOW);
  s.put('cache/greenlight/allowance.json', JSON.stringify({ at, week: { used: 95, resets: at + 6 * 24 * 3600_000 } }));
  expect((await s.call('deliver', BOAT, 'x', '--all')).err).toContain('Nobody was called');
  expect((await s.call('deliver', BOAT, 'x', '--all', '--now')).out).toContain('4 departments are called into the room of harbour/first-boat: light, motion, production, sound');
});

it('an agent of a room speaks only as itself', async () => {
  const s = studio({ env: { GREENLIGHT_ROOM: BOAT, GREENLIGHT_ROOM_ME: 'light first-boat-light' } });
  for (const who of ['director', 'patron', 'sound']) expect((await s.call('room', BOAT, 'say', who, 'Go on')).err).toContain('speak only as yourself');
  expect((await s.call('feed', 'post', BOAT, 'director', 'test', '-', 'x')).err).toContain('speak only as yourself');
  expect((await s.call('room', BOAT, 'say', 'light', 'Go on')).code).toBe(0);
  expect((await s.call('room', BOAT, 'say', 'first-boat-light', 'Go on')).code).toBe(0);
});

it('the command says no', async () => {
  const c = await called();
  expect((await c.call('deliver', BOAT, 'Again')).err).toContain('A crew is in this room already');
  expect((await c.call('deliver', 'harbour/quay', 'x', '--with', 'nobody')).err).toContain('No department nobody');
  expect((await c.call('deliver', 'harbour/quay', '--go-on')).err).toContain('not paused');
  const bare = await c.call('deliver', 'harbour/quay', 'x');
  expect(bare.code).toBe(1);
  expect(bare.err).toMatch(/^Nobody was called.*There are: light, motion, production, sound\. Every one of them: --all/s);
  const inside = studio({ env: { GREENLIGHT_ROOM: BOAT } });
  expect((await inside.call('deliver', 'harbour/quay', 'Everybody here')).err).toContain('You work in the room of');
  expect(existsSync(join(inside.root, 'studio/areas/harbour/quay/room'))).toBe(false);
});
